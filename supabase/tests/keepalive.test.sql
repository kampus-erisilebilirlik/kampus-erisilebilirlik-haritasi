-- keepalive: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(5);

set local role anon;
select isnt(keepalive(), null, 'anon keepalive çağırabilir ve zaman damgası döner');
select keepalive();
select is((select count(*) from keepalive), 0::bigint, 'anon tabloyu okuyamaz');
select throws_ok(
  $$ insert into keepalive (id) values (2) $$,
  '42501', null, 'anon tabloya doğrudan yazamaz'
);
reset role;

select is((select count(*) from keepalive), 1::bigint, 'tabloda tek satır kalır');
select is((select pings from keepalive), 2::bigint, 'her çağrı sayacı artırır');

select * from finish();
rollback;
