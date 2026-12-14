-- Yönetici bildirim işlemleri (#5): onay tek transaction'da, yalnızca bekleyen bildirimde

create function approve_report(p_report_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  r issue_reports;
begin
  if not is_admin() then
    raise exception 'forbidden';
  end if;
  update issue_reports set status = 'approved'
  where id = p_report_id and status = 'pending'
  returning * into r;
  if r.id is null then
    raise exception 'not_pending';
  end if;
  update points set status = r.reported_status where id = r.point_id;
end;
$$;

create function reject_report(p_report_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then
    raise exception 'forbidden';
  end if;
  update issue_reports set status = 'rejected'
  where id = p_report_id and status = 'pending';
  if not found then
    raise exception 'not_pending';
  end if;
end;
$$;

-- Etki ölçümü (#20) için son N günün açılış toplamı ve bildirim sayıları
create function admin_stats(p_days integer default 30)
returns table (opens bigint, pending bigint, approved bigint, rejected bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then
    raise exception 'forbidden';
  end if;
  return query select
    (select coalesce(sum(count), 0)::bigint from daily_opens where day > current_date - p_days),
    (select count(*) from issue_reports where status = 'pending'),
    (select count(*) from issue_reports where status = 'approved' and created_at > now() - make_interval(days => p_days)),
    (select count(*) from issue_reports where status = 'rejected' and created_at > now() - make_interval(days => p_days));
end;
$$;

revoke execute on function approve_report(uuid) from public, anon;
revoke execute on function reject_report(uuid) from public, anon;
revoke execute on function admin_stats(integer) from public, anon;
grant execute on function approve_report(uuid) to authenticated;
grant execute on function reject_report(uuid) to authenticated;
grant execute on function admin_stats(integer) to authenticated;
