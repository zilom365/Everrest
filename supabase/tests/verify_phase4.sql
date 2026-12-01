-- Run after 20261130000200_cemetery_management.sql in Supabase SQL Editor.
-- The transaction creates fictional verification rows and rolls them all back.
begin;

do $$
declare
  v_cemetery_id uuid;
  v_section_id uuid;
  v_row_id uuid;
  v_full_plot_id uuid;
  v_next_plot_id uuid;
  v_record_id uuid;
  v_status public.plot_status;
  v_occupancy integer;
begin
  if to_regclass('public.cemeteries') is null
    or to_regclass('public.sections') is null
    or to_regclass('public.rows') is null
    or to_regclass('public.plots') is null
    or to_regclass('public.deceased_records') is null
    or to_regclass('public.admin_cemetery_statistics') is null
    or to_regclass('public.admin_plot_occupancy') is null then
    raise exception 'Phase 4 tables or views are missing';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.cemeteries'::regclass)
    or not (select relrowsecurity from pg_class where oid = 'public.sections'::regclass)
    or not (select relrowsecurity from pg_class where oid = 'public.rows'::regclass)
    or not (select relrowsecurity from pg_class where oid = 'public.plots'::regclass) then
    raise exception 'RLS must stay enabled on the cemetery hierarchy';
  end if;

  if has_table_privilege('anon', 'public.cemeteries', 'INSERT')
    or has_table_privilege('anon', 'public.cemeteries', 'UPDATE')
    or has_table_privilege('anon', 'public.sections', 'INSERT')
    or has_table_privilege('anon', 'public.rows', 'INSERT')
    or has_table_privilege('anon', 'public.plots', 'INSERT') then
    raise exception 'Anonymous visitors have a write grant on cemetery management data';
  end if;

  if not has_table_privilege('anon', 'public.public_cemeteries', 'SELECT')
    or has_table_privilege('anon', 'public.admin_cemetery_statistics', 'SELECT') then
    raise exception 'Public cemetery visibility or private statistics grants are incorrect';
  end if;

  if has_column_privilege('anon', 'public.cemeteries', 'contact_phone', 'SELECT')
    or has_column_privilege('anon', 'public.cemeteries', 'contact_email', 'SELECT')
    or has_column_privilege('anon', 'public.cemeteries', 'contact_is_public', 'SELECT') then
    raise exception 'Anonymous clients must not read cemetery contact columns directly';
  end if;

  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'plots_row_code_lower_unique_idx'
  ) or not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'rows_section_code_lower_unique_idx'
  ) then
    raise exception 'Case-insensitive row/plot code uniqueness indexes are missing';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'deceased_records'
      and column_name = 'plot_id'
  ) then
    raise exception 'The existing deceased_records.plot_id relationship must be preserved';
  end if;
  if to_regclass('public.burial_assignments') is not null then
    raise exception 'A redundant burial_assignments table was created';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'cemeteries'
      and policyname = 'cemeteries_insert_platform_admin' and roles @> array['authenticated']::name[]
  ) or not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'sections'
      and policyname = 'sections_admin_all' and roles @> array['authenticated']::name[]
  ) or not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'rows'
      and policyname = 'rows_admin_all' and roles @> array['authenticated']::name[]
  ) or not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'plots'
      and policyname = 'plots_admin_all' and roles @> array['authenticated']::name[]
  ) or not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'rows'
      and policyname = 'rows_read_public' and qual ilike '%is_active%'
  ) or not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'plots'
      and policyname = 'plots_read_public' and qual ilike '%archived_at%'
  ) or not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'deceased_records'
      and policyname = 'deceased_records_read_published' and qual ilike '%archived_at%'
  ) then
    raise exception 'Administrator or public archive-filter RLS policies are missing';
  end if;

  -- Create temporary fictional hierarchy. The final ROLLBACK leaves no records behind.
  insert into public.cemeteries (name, slug, status)
  values ('Phase 4 Verification Garden', 'phase-4-check-' || replace(gen_random_uuid()::text, '-', ''), 'draft')
  returning id into v_cemetery_id;

  insert into public.sections (cemetery_id, name, code)
  values (v_cemetery_id, 'Verification Section', 'CHECK')
  returning id into v_section_id;

  insert into public.rows (section_id, label, code)
  values (v_section_id, 'Verification Row', 'CHECK-01')
  returning id into v_row_id;

  insert into public.plots (row_id, plot_number, plot_code, capacity, status)
  values (v_row_id, 'CHECK-001', 'CHECK-001', 1, 'available')
  returning id into v_full_plot_id;

  insert into public.deceased_records (plot_id, public_slug, status)
  values (v_full_plot_id, 'phase-4-check-' || replace(gen_random_uuid()::text, '-', ''), 'draft')
  returning id into v_record_id;

  select status into v_status from public.plots where id = v_full_plot_id;
  select current_occupancy into v_occupancy from public.admin_plot_occupancy where plot_id = v_full_plot_id;
  if v_status <> 'occupied'::public.plot_status or v_occupancy <> 1 then
    raise exception 'Occupancy did not update the plot status/count';
  end if;

  begin
    insert into public.deceased_records (plot_id, public_slug, status)
    values (v_full_plot_id, 'phase-4-check-' || replace(gen_random_uuid()::text, '-', ''), 'draft');
    raise exception 'Capacity check did not reject an over-capacity assignment';
  exception when check_violation then
    null;
  end;

  begin
    update public.plots set status = 'unavailable'::public.plot_status where id = v_full_plot_id;
    raise exception 'Status check did not reject maintenance on an occupied plot';
  exception when check_violation then
    null;
  end;

  insert into public.plots (row_id, plot_number, plot_code, capacity, status)
  values (v_row_id, 'CHECK-002', 'CHECK-002', 1, 'available')
  returning id into v_next_plot_id;

  update public.deceased_records set plot_id = v_next_plot_id where id = v_record_id;
  select status into v_status from public.plots where id = v_full_plot_id;
  if v_status <> 'available'::public.plot_status then
    raise exception 'The vacated plot did not return to Available';
  end if;
  select status into v_status from public.plots where id = v_next_plot_id;
  if v_status <> 'occupied'::public.plot_status then
    raise exception 'The destination plot did not become Occupied';
  end if;
end;
$$;

-- Prove authenticated non-admin users cannot create management records.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000000';
do $$
begin
  insert into public.cemeteries (name, slug, status)
  values ('Unauthorized Verification Cemetery', 'unauthorized-phase-4-check-' || replace(gen_random_uuid()::text, '-', ''), 'draft');
  raise exception 'An authenticated non-admin unexpectedly created a cemetery';
exception when insufficient_privilege then
  null;
end;
$$;
reset role;

rollback;

select 'Phase 4 hierarchy security, unique codes, capacity, and occupancy checks passed; fictional test rows were rolled back.' as verification_result;
