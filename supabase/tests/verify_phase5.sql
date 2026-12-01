-- Run after 20261130000300_interactive_cemetery_maps.sql.
-- Creates fictional map data inside a transaction and rolls it all back.
begin;

do $$
declare
  v_cemetery_id uuid;
  v_section_id uuid;
  v_row_id uuid;
  v_plot_id uuid;
  v_private_plot_id uuid;
  v_entrance_id uuid;
  v_plot_node_id uuid;
  v_public_record_id uuid;
  v_private_location_record_id uuid;
  v_draft_cemetery_id uuid;
  v_visible_features integer;
  v_base_feature_types text;
  v_public_feature_types text;
begin
  if to_regclass('public.cemetery_map_layouts') is null
    or to_regclass('public.cemetery_map_features') is null
    or to_regclass('public.public_cemetery_map_layouts') is null
    or to_regclass('public.public_cemetery_map_features') is null then
    raise exception 'Phase 5 map tables or public views are missing';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.cemetery_map_layouts'::regclass)
    or not (select relrowsecurity from pg_class where oid = 'public.cemetery_map_features'::regclass) then
    raise exception 'RLS must be enabled on both map tables';
  end if;

  if has_table_privilege('anon', 'public.cemetery_map_layouts', 'SELECT')
    or has_table_privilege('anon', 'public.cemetery_map_features', 'SELECT')
    or has_table_privilege('anon', 'public.cemetery_map_features', 'INSERT') then
    raise exception 'Anonymous visitors have direct access to private map tables';
  end if;

  if not has_table_privilege('anon', 'public.public_cemetery_map_layouts', 'SELECT')
    or not has_table_privilege('anon', 'public.public_cemetery_map_features', 'SELECT')
    or not has_table_privilege('anon', 'public.public_memorials', 'SELECT') then
    raise exception 'Anonymous public map or memorial search views are not readable';
  end if;

  if has_table_privilege('authenticated', 'public.cemetery_map_layouts', 'INSERT') is false
    or has_table_privilege('authenticated', 'public.cemetery_map_features', 'UPDATE') is false then
    raise exception 'Authenticated admin editing grants are missing';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'cemetery_map_layouts'
      and policyname = 'cemetery_map_layouts_admin_all'
      and roles @> array['authenticated']::name[]
  ) or not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'cemetery_map_features'
      and policyname = 'cemetery_map_features_admin_all'
      and roles @> array['authenticated']::name[]
  ) then
    raise exception 'Admin-only map RLS policies are missing';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'public_memorials'
      and column_name = 'plot_id'
  ) then
    raise exception 'Public memorial search cannot link an opted-in record to its plot';
  end if;

  if not exists (select 1 from storage.buckets where id = 'cemetery-layouts' and not public)
    or not exists (
      select 1 from pg_policies
      where schemaname = 'storage' and tablename = 'objects'
        and policyname = 'cemetery_layouts_public_read_published'
    ) then
    raise exception 'Cemetery site plans must use the private bucket and publication-gated policy';
  end if;

  -- Fictional published records exercise the allowlisted views and saved graph.
  insert into public.cemeteries (name, slug, status, latitude, longitude)
  values (
    'Phase 5 Verification Garden',
    'phase-5-check-' || replace(gen_random_uuid()::text, '-', ''),
    'published', 23.7806, 90.4070
  ) returning id into v_cemetery_id;

  insert into public.sections (cemetery_id, name, code)
  values (v_cemetery_id, 'Verification Section', 'P5-CHECK')
  returning id into v_section_id;

  insert into public.rows (section_id, label, code)
  values (v_section_id, 'Verification Row', 'P5-CHECK-01')
  returning id into v_row_id;

  insert into public.plots (row_id, plot_number, plot_code, capacity, map_x, map_y)
  values (v_row_id, 'P5-001', 'P5-CHECK-001', 2, 0.82, 0.74)
  returning id into v_plot_id;

  insert into public.plots (row_id, plot_number, plot_code, capacity)
  values (v_row_id, 'P5-002', 'P5-CHECK-002', 1)
  returning id into v_private_plot_id;

  insert into public.deceased_records (plot_id, public_slug, public_name, status, show_location, published_at)
  values (v_plot_id, 'phase-5-public-' || replace(gen_random_uuid()::text, '-', ''), 'Phase Five Public Test', 'published', true, now())
  returning id into v_public_record_id;

  insert into public.deceased_records (plot_id, public_slug, public_name, status, show_location, published_at)
  values (v_private_plot_id, 'phase-5-hidden-' || replace(gen_random_uuid()::text, '-', ''), 'Phase Five Hidden Location Test', 'published', false, now())
  returning id into v_private_location_record_id;

  insert into public.cemetery_map_layouts (cemetery_id, entrance_latitude, entrance_longitude)
  values (v_cemetery_id, 23.7807, 90.4071);

  insert into public.cemeteries (name, slug, status)
  values ('Phase 5 Draft Verification Garden', 'phase-5-draft-' || replace(gen_random_uuid()::text, '-', ''), 'draft')
  returning id into v_draft_cemetery_id;
  insert into public.cemetery_map_layouts (cemetery_id) values (v_draft_cemetery_id);
  insert into public.cemetery_map_features (cemetery_id, feature_type, label, position_x, position_y)
  values (v_draft_cemetery_id, 'entrance', 'Draft Gate', 0.1, 0.1);

  insert into public.cemetery_map_features (cemetery_id, feature_type, label, position_x, position_y)
  values (v_cemetery_id, 'entrance', 'Verification Gate', 0.08, 0.10)
  returning id into v_entrance_id;

  insert into public.cemetery_map_features (cemetery_id, feature_type, label, plot_id, position_x, position_y)
  values (v_cemetery_id, 'navigation_node', 'Verification Plot P5-001', v_plot_id, 0.82, 0.74)
  returning id into v_plot_node_id;

  insert into public.cemetery_map_features (cemetery_id, feature_type, label, from_node_id, to_node_id)
  values (v_cemetery_id, 'walkway', 'Verification Path', v_entrance_id, v_plot_node_id);

  select count(*) into v_visible_features
  from public.public_cemetery_map_features
  where cemetery_id = v_cemetery_id;

  select string_agg(feature_type, ', ' order by feature_type) into v_base_feature_types
  from public.cemetery_map_features
  where cemetery_id = v_cemetery_id;

  select string_agg(feature_type, ', ' order by feature_type) into v_public_feature_types
  from public.public_cemetery_map_features
  where cemetery_id = v_cemetery_id;

  if v_visible_features <> 3 then
    raise exception 'Published map should expose entrance, plot node, and saved walkway; got %', v_visible_features
      using detail = format('Base-table feature types: %s. Public-view feature types: %s.',
        coalesce(v_base_feature_types, '(none)'), coalesce(v_public_feature_types, '(none)'));
  end if;

  if not exists (
    select 1 from public.public_cemetery_map_layouts where cemetery_id = v_cemetery_id
  ) then
    raise exception 'Published cemetery layout did not appear in the public map view';
  end if;

  if not exists (
    select 1 from public.public_memorials
    where deceased_record_id = v_public_record_id and cemetery_id = v_cemetery_id and plot_id = v_plot_id
  ) then
    raise exception 'A published memorial with show_location enabled did not include its plot reference';
  end if;

  if exists (
    select 1 from public.public_memorials
    where deceased_record_id = v_private_location_record_id
      and (cemetery_id is not null or plot_id is not null or plot_number is not null)
  ) then
    raise exception 'A memorial with show_location disabled exposed its cemetery or plot';
  end if;

  if exists (
    select 1 from public.public_cemetery_map_layouts where cemetery_id = v_draft_cemetery_id
  ) or exists (
    select 1 from public.public_cemetery_map_features where cemetery_id = v_draft_cemetery_id
  ) then
    raise exception 'An unpublished cemetery layout or feature appeared in a public map view';
  end if;
end;
$$;

rollback;

select 'Phase 5 map publication, plot privacy, saved route graph, and RLS checks passed; fictional records rolled back.' as verification_result;
