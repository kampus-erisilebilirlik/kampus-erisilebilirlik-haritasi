-- Yönetici panelinden nokta ekleme/düzenleme/silme: birim, seed script'i olmadan veriyi güncel tutar

-- Düzenleme formu şerit metre ölçümlerini de gösterir; yeni kolonlar sona eklenir (create or replace view kuralı)
create or replace view v_points with (security_invoker = true) as
select id, building_id, type, name, floor, status, photo_path, verbal_directions,
       has_tactile_paving, ramp_slope_pct, ramp_width_cm, ramp_has_handrail,
       ts9111_compliant, updated_at,
       st_y(location::geometry) as lat, st_x(location::geometry) as lng,
       ramp_length_cm, ramp_rise_cm, ramp_handrail_sides
from points;

-- p_id null: yeni nokta. Rampa dışındaki türlerde rampa ölçümleri silinir; ramp_has_handrail korkuluk tarafından türetilir
create function admin_save_point(
  p_id uuid,
  p_building_id uuid,
  p_type point_type,
  p_name text,
  p_lat double precision,
  p_lng double precision,
  p_floor smallint,
  p_status point_status,
  p_verbal_directions text,
  p_has_tactile_paving boolean,
  p_ramp_slope_pct numeric,
  p_ramp_width_cm smallint,
  p_ramp_length_cm smallint,
  p_ramp_rise_cm smallint,
  p_ramp_handrail_sides smallint,
  p_ts9111_compliant boolean
) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_id uuid;
  v_ramp boolean := p_type = 'ramp';
  v_location geography;
begin
  if not is_admin() then
    raise exception 'forbidden';
  end if;
  if coalesce(btrim(p_name), '') = '' then
    raise exception 'invalid_name';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'invalid_location';
  end if;
  if p_building_id is not null and not exists (select 1 from buildings where id = p_building_id) then
    raise exception 'invalid_building';
  end if;

  v_location := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;

  if p_id is null then
    insert into points (
      building_id, type, name, location, floor, status, verbal_directions, has_tactile_paving,
      ramp_slope_pct, ramp_width_cm, ramp_length_cm, ramp_rise_cm, ramp_handrail_sides,
      ramp_has_handrail, ts9111_compliant
    ) values (
      p_building_id, p_type, btrim(p_name), v_location, p_floor, p_status,
      coalesce(btrim(p_verbal_directions), ''), p_has_tactile_paving,
      case when v_ramp then p_ramp_slope_pct end,
      case when v_ramp then p_ramp_width_cm end,
      case when v_ramp then p_ramp_length_cm end,
      case when v_ramp then p_ramp_rise_cm end,
      case when v_ramp then p_ramp_handrail_sides end,
      case when v_ramp and p_ramp_handrail_sides is not null then p_ramp_handrail_sides > 0 end,
      case when v_ramp then p_ts9111_compliant end
    )
    returning id into v_id;
  else
    update points set
      building_id = p_building_id,
      type = p_type,
      name = btrim(p_name),
      location = v_location,
      floor = p_floor,
      status = p_status,
      verbal_directions = coalesce(btrim(p_verbal_directions), ''),
      has_tactile_paving = p_has_tactile_paving,
      ramp_slope_pct = case when v_ramp then p_ramp_slope_pct end,
      ramp_width_cm = case when v_ramp then p_ramp_width_cm end,
      ramp_length_cm = case when v_ramp then p_ramp_length_cm end,
      ramp_rise_cm = case when v_ramp then p_ramp_rise_cm end,
      ramp_handrail_sides = case when v_ramp then p_ramp_handrail_sides end,
      ramp_has_handrail = case when v_ramp and p_ramp_handrail_sides is not null then p_ramp_handrail_sides > 0 end,
      ts9111_compliant = case when v_ramp then p_ts9111_compliant end
    where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'not_found';
    end if;
  end if;
  return v_id;
end;
$$;

-- Bildirimler cascade ile silinir, yol ağı düğümünün nokta bağı kopar (on delete set null)
create function admin_delete_point(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then
    raise exception 'forbidden';
  end if;
  delete from points where id = p_id;
  if not found then
    raise exception 'not_found';
  end if;
end;
$$;

revoke execute on function admin_save_point(uuid, uuid, point_type, text, double precision, double precision, smallint, point_status, text, boolean, numeric, smallint, smallint, smallint, smallint, boolean) from public, anon;
revoke execute on function admin_delete_point(uuid) from public, anon;
grant execute on function admin_save_point(uuid, uuid, point_type, text, double precision, double precision, smallint, point_status, text, boolean, numeric, smallint, smallint, smallint, smallint, boolean) to authenticated;
grant execute on function admin_delete_point(uuid) to authenticated;
