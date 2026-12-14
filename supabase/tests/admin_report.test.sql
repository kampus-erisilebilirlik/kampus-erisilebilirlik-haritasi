-- approve_report / reject_report / admin_stats: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000ad01', 'admin@test'),
  ('00000000-0000-0000-0000-00000000aa02', 'user@test');
insert into admins (user_id) values ('00000000-0000-0000-0000-00000000ad01');

insert into points (id, type, name, location, status) values
  ('00000000-0000-0000-0000-0000000000a1', 'elevator', 'Asansör', 'POINT(32.5 37.9)', 'working');

insert into issue_reports (id, point_id, reported_status, status) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000a1', 'broken', 'pending'),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000a1', 'unknown', 'pending'),
  ('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-0000000000a1', 'working', 'pending');

insert into daily_opens (day, count) values
  (current_date, 5), (current_date - 10, 7), (current_date - 40, 100);

-- anon ve yönetici olmayan kullanıcı
set local role anon;
set local request.jwt.claims = '{"role": "anon"}';
select throws_ok($$select approve_report('00000000-0000-0000-0000-0000000000f1')$$, '42501', null, 'anon approve_report çalıştıramaz');

set local role authenticated;
set local request.jwt.claims = '{"role": "authenticated", "sub": "00000000-0000-0000-0000-00000000aa02"}';
select throws_ok($$select approve_report('00000000-0000-0000-0000-0000000000f1')$$, 'P0001', 'forbidden', 'yönetici olmayan onaylayamaz');
select throws_ok($$select reject_report('00000000-0000-0000-0000-0000000000f1')$$, 'P0001', 'forbidden', 'yönetici olmayan reddedemez');
select throws_ok($$select * from admin_stats()$$, 'P0001', 'forbidden', 'yönetici olmayan istatistik göremez');

-- yönetici
set local request.jwt.claims = '{"role": "authenticated", "sub": "00000000-0000-0000-0000-00000000ad01"}';
select lives_ok($$select approve_report('00000000-0000-0000-0000-0000000000f1')$$, 'yönetici onaylar');
select is((select status::text from points where id = '00000000-0000-0000-0000-0000000000a1'), 'broken', 'onay nokta durumunu bildirilen duruma çeker');
select is((select status::text from issue_reports where id = '00000000-0000-0000-0000-0000000000f1'), 'approved', 'bildirim onaylandı olur');
select throws_ok($$select approve_report('00000000-0000-0000-0000-0000000000f1')$$, 'P0001', 'not_pending', 'aynı bildirim ikinci kez onaylanamaz');

select lives_ok($$select reject_report('00000000-0000-0000-0000-0000000000f2')$$, 'yönetici reddeder');
select is((select status::text from points where id = '00000000-0000-0000-0000-0000000000a1'), 'broken', 'red nokta durumunu değiştirmez');
select throws_ok($$select approve_report('00000000-0000-0000-0000-0000000000f2')$$, 'P0001', 'not_pending', 'reddedilen bildirim onaylanamaz');
select throws_ok($$select reject_report('00000000-0000-0000-0000-0000000000f1')$$, 'P0001', 'not_pending', 'onaylanan bildirim reddedilemez');

select results_eq(
  $$select opens, pending, approved, rejected from admin_stats()$$,
  $$values (12::bigint, 1::bigint, 1::bigint, 1::bigint)$$,
  '30 günlük açılış toplamı ve bildirim sayıları'
);

select * from finish();
rollback;
