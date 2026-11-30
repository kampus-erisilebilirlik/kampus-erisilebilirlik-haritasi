-- Free plan, düşük veritabanı etkinliğinde projeyi duraklatır. Salt okuma ping'i 23 Kasım'da başarılıyken
-- proje 26 Kasım'da yine duraklatıldı; keepalive artık gerçek bir yazma yapar (tek satırlık zaman damgası)
create table keepalive (
  id smallint primary key default 1 check (id = 1),
  pinged_at timestamptz not null default now(),
  pings bigint not null default 0
);
alter table keepalive enable row level security;
create policy keepalive_admin_read on keepalive for select using (is_admin());

-- anon tabloya yazamaz, yalnızca bu fonksiyonu çağırır; çağrının tek etkisi zaman damgasını güncellemek
create function keepalive() returns timestamptz
language sql security definer set search_path = public as $$
  insert into keepalive (id, pinged_at, pings) values (1, now(), 1)
  on conflict (id) do update set pinged_at = now(), pings = keepalive.pings + 1
  returning pinged_at;
$$;
revoke execute on function keepalive() from public;
grant execute on function keepalive() to anon, authenticated;
