-- admin_save_point / admin_delete_point: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000ad01', 'admin@test'),
  ('00000000-0000-0000-0000-00000000aa02', 'user@test');
insert into admins (user_id) values ('00000000-0000-0000-0000-00000000ad01');

insert into buildings (id, slug, name, location) values
  ('00000000-0000-0000-0000-0000000000b1', 'kutuphane', 'Kütüphane', 'POINT(32.5 38.0)');
insert into points (id, type, name, location, status) values
  ('00000000-0000-0000-0000-0000000000a1', 'elevator', 'Asansör', 'POINT(32.5 37.9)', 'working');
insert into issue_reports (point_id) values ('00000000-0000-0000-0000-0000000000a1');

set local role anon;
set local request.jwt.claims = '{"role": "anon"}';
select throws_ok(
  $$select admin_save_point(null, null, 'ramp', 'R', 38, 32.5, null, 'unknown', '', null, null, null, null, null, null, null)$$,
  '42501', null, 'anon admin_save_point çalıştıramaz');
select throws_ok($$select admin_delete_point('00000000-0000-0000-0000-0000000000a1')$$, '42501', null, 'anon admin_delete_point çalıştıramaz');

set local role authenticated;
set local request.jwt.claims = '{"role": "authenticated", "sub": "00000000-0000-0000-0000-00000000aa02"}';
select throws_ok(
  $$select admin_save_point(null, null, 'ramp', 'R', 38, 32.5, null, 'unknown', '', null, null, null, null, null, null, null)$$,
  'P0001', 'forbidden', 'yönetici olmayan nokta ekleyemez');
select throws_ok($$select admin_delete_point('00000000-0000-0000-0000-0000000000a1')$$, 'P0001', 'forbidden', 'yönetici olmayan nokta silemez');

set local request.jwt.claims = '{"role": "authenticated", "sub": "00000000-0000-0000-0000-00000000ad01"}';
select throws_ok(
  $$select admin_save_point(null, null, 'ramp', '   ', 38, 32.5, null, 'unknown', '', null, null, null, null, null, null, null)$$,
  'P0001', 'invalid_name', 'boş ad reddedilir');
select throws_ok(
  $$select admin_save_point(null, null, 'ramp', 'R', 95, 32.5, null, 'unknown', '', null, null, null, null, null, null, null)$$,
  'P0001', 'invalid_location', 'geçersiz enlem reddedilir');
select throws_ok(
  $$select admin_save_point(null, '00000000-0000-0000-0000-0000000000ff', 'ramp', 'R', 38, 32.5, null, 'unknown', '', null, null, null, null, null, null, null)$$,
  'P0001', 'invalid_building', 'olmayan bina reddedilir');
select throws_ok(
  $$select admin_save_point('00000000-0000-0000-0000-0000000000ff', null, 'ramp', 'R', 38, 32.5, null, 'unknown', '', null, null, null, null, null, null, null)$$,
  'P0001', 'not_found', 'olmayan nokta güncellenemez');

-- Yeni rampa
create temp table saved on commit drop as
select admin_save_point(null, '00000000-0000-0000-0000-0000000000b1', 'ramp', '  Giriş rampası ', 38.01, 32.51, 0::smallint,
  'working', ' Ana kapının solunda ', true, 6.5, 120::smallint, 400::smallint, 26::smallint, 1::smallint, false) as id;
select is((select name from v_points where id = (select id from saved)), 'Giriş rampası', 'ad kırpılarak eklenir');
select is((select verbal_directions from v_points where id = (select id from saved)), 'Ana kapının solunda', 'tarif kırpılır');
select ok((select abs(lat - 38.01) < 1e-9 and abs(lng - 32.51) < 1e-9 from v_points where id = (select id from saved)), 'konum enlem/boylam sırasıyla yazılır');
select is((select ramp_has_handrail from points where id = (select id from saved)), true, 'korkuluk tarafından ramp_has_handrail türetilir');
select is((select ramp_handrail_sides::int from v_points where id = (select id from saved)), 1, 'v_points korkuluk tarafını döner');

-- Türü asansöre çevirince rampa ölçümleri temizlenir
select lives_ok(
  $$select admin_save_point((select id from saved), null, 'elevator', 'Asansör 2', 38.01, 32.51, 1::smallint,
    'broken', '', null, 6.5, 120::smallint, 400::smallint, 26::smallint, 1::smallint, false)$$,
  'yönetici noktayı günceller');
select ok(
  (select ramp_slope_pct is null and ramp_width_cm is null and ramp_length_cm is null and ramp_handrail_sides is null
     and ramp_has_handrail is null and ts9111_compliant is null and building_id is null and status = 'broken'
   from points where id = (select id from saved)),
  'rampa dışı türde ölçümler silinir, diğer alanlar güncellenir');

select lives_ok($$select admin_delete_point('00000000-0000-0000-0000-0000000000a1')$$, 'yönetici nokta siler');
select is((select count(*)::int from issue_reports), 0, 'silinen noktanın bildirimleri de silinir');

select * from finish();
rollback;
