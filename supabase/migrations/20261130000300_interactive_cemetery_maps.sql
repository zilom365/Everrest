-- Phase 5: persistent map layouts, public allowlisted reads, and admin-only editing.
-- Real-world coordinates are supplied by administrators; no sample locations are seeded.

create table public.cemetery_map_layouts (
  id uuid primary key default gen_random_uuid(),
  cemetery_id uuid not null unique references public.cemeteries(id) on delete restrict,
  background_image_path text,
  entrance_latitude numeric(9, 6) check (entrance_latitude is null or entrance_latitude between -90 and 90),
  entrance_longitude numeric(9, 6) check (entrance_longitude is null or entrance_longitude between -180 and 180),
  entrance_label text not null default 'Main Gate' check (char_length(trim(entrance_label)) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((entrance_latitude is null) = (entrance_longitude is null))
);

create table public.cemetery_map_features (
  id uuid primary key default gen_random_uuid(),
  cemetery_id uuid not null references public.cemeteries(id) on delete restrict,
  feature_type text not null check (feature_type in ('section_label', 'row_label', 'entrance', 'navigation_node', 'walkway', 'landmark')),
  label text not null check (char_length(trim(label)) between 1 and 140),
  section_id uuid references public.sections(id) on delete restrict,
  row_id uuid references public.rows(id) on delete restrict,
  plot_id uuid references public.plots(id) on delete restrict,
  position_x numeric(7, 6) check (position_x is null or position_x between 0 and 1),
  position_y numeric(7, 6) check (position_y is null or position_y between 0 and 1),
  from_node_id uuid references public.cemetery_map_features(id) on delete restrict,
  to_node_id uuid references public.cemetery_map_features(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (feature_type = 'walkway' and from_node_id is not null and to_node_id is not null
      and from_node_id <> to_node_id and position_x is null and position_y is null)
    or
    (feature_type <> 'walkway' and from_node_id is null and to_node_id is null
      and position_x is not null and position_y is not null)
  ),
  check (feature_type in ('section_label', 'row_label') or section_id is null),
  check (feature_type = 'row_label' or row_id is null),
  check (feature_type = 'navigation_node' or plot_id is null)
);

create unique index cemetery_map_layout_background_path_idx
  on public.cemetery_map_layouts (background_image_path) where background_image_path is not null;
create unique index cemetery_map_one_entrance_idx
  on public.cemetery_map_features (cemetery_id) where feature_type = 'entrance';
create unique index cemetery_map_section_label_idx
  on public.cemetery_map_features (section_id) where feature_type = 'section_label';
create unique index cemetery_map_row_label_idx
  on public.cemetery_map_features (row_id) where feature_type = 'row_label';
create unique index cemetery_map_plot_node_idx
  on public.cemetery_map_features (plot_id) where plot_id is not null;
create index cemetery_map_features_cemetery_idx
  on public.cemetery_map_features (cemetery_id, feature_type);

create or replace function public.validate_cemetery_map_feature()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cemetery_id uuid;
  v_from_type text;
  v_to_type text;
  v_plot_x numeric;
  v_plot_y numeric;
begin
  if new.section_id is not null then
    select cemetery_id into v_cemetery_id from public.sections where id = new.section_id;
    if v_cemetery_id is distinct from new.cemetery_id then
      raise exception 'The selected section belongs to a different cemetery.' using errcode = '23514';
    end if;
  end if;

  if new.row_id is not null then
    select s.cemetery_id into v_cemetery_id
    from public.rows r join public.sections s on s.id = r.section_id
    where r.id = new.row_id;
    if v_cemetery_id is distinct from new.cemetery_id then
      raise exception 'The selected row belongs to a different cemetery.' using errcode = '23514';
    end if;
  end if;

  if new.plot_id is not null then
    select c.id, p.map_x, p.map_y into v_cemetery_id, v_plot_x, v_plot_y
    from public.plots p
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    join public.cemeteries c on c.id = s.cemetery_id
    where p.id = new.plot_id;
    if v_cemetery_id is distinct from new.cemetery_id then
      raise exception 'The selected plot belongs to a different cemetery.' using errcode = '23514';
    end if;
    if v_plot_x is null or v_plot_y is null then
      raise exception 'Place the plot on the layout before connecting it to a navigation node.' using errcode = '23514';
    end if;
    new.position_x := v_plot_x;
    new.position_y := v_plot_y;
  end if;

  if new.feature_type = 'walkway' then
    select cemetery_id, feature_type into v_cemetery_id, v_from_type
    from public.cemetery_map_features where id = new.from_node_id;
    if v_cemetery_id is distinct from new.cemetery_id or v_from_type not in ('entrance', 'navigation_node') then
      raise exception 'A walkway must start at an entrance or navigation node in this cemetery.' using errcode = '23514';
    end if;
    select cemetery_id, feature_type into v_cemetery_id, v_to_type
    from public.cemetery_map_features where id = new.to_node_id;
    if v_cemetery_id is distinct from new.cemetery_id or v_to_type not in ('entrance', 'navigation_node') then
      raise exception 'A walkway must end at an entrance or navigation node in this cemetery.' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;
revoke all on function public.validate_cemetery_map_feature() from public, anon, authenticated;
create trigger cemetery_map_feature_validate
  before insert or update on public.cemetery_map_features
  for each row execute function public.validate_cemetery_map_feature();

create or replace function public.sync_cemetery_map_plot_node()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.cemetery_map_features
  set position_x = new.map_x, position_y = new.map_y
  where plot_id = new.id and feature_type = 'navigation_node';
  return new;
end;
$$;
revoke all on function public.sync_cemetery_map_plot_node() from public, anon, authenticated;
create trigger plots_sync_cemetery_map_node
  after update of map_x, map_y on public.plots
  for each row execute function public.sync_cemetery_map_plot_node();

create trigger cemetery_map_layouts_set_updated_at
  before update on public.cemetery_map_layouts
  for each row execute function public.set_updated_at();
create trigger cemetery_map_features_set_updated_at
  before update on public.cemetery_map_features
  for each row execute function public.set_updated_at();

alter table public.cemetery_map_layouts enable row level security;
alter table public.cemetery_map_features enable row level security;

revoke all on public.cemetery_map_layouts, public.cemetery_map_features from public, anon, authenticated;

create policy cemetery_map_layouts_admin_all
  on public.cemetery_map_layouts for all to authenticated
  using ((select public.has_cemetery_admin(cemetery_id)))
  with check ((select public.has_cemetery_admin(cemetery_id)));
create policy cemetery_map_features_admin_all
  on public.cemetery_map_features for all to authenticated
  using ((select public.has_cemetery_admin(cemetery_id)))
  with check ((select public.has_cemetery_admin(cemetery_id)));

grant select, insert, update, delete on public.cemetery_map_layouts, public.cemetery_map_features to authenticated;

create or replace view public.public_cemetery_map_layouts
with (security_invoker = false, security_barrier = true)
as
select l.id, l.cemetery_id, l.background_image_path,
  l.entrance_latitude, l.entrance_longitude, l.entrance_label
from public.cemetery_map_layouts l
join public.cemeteries c on c.id = l.cemetery_id
where c.status = 'published';

create or replace view public.public_cemetery_map_features
with (security_invoker = false, security_barrier = true)
as
select f.id, f.cemetery_id, f.feature_type, f.label, f.section_id, f.row_id, f.plot_id,
  case when f.plot_id is null then f.position_x else p.map_x end as position_x,
  case when f.plot_id is null then f.position_y else p.map_y end as position_y,
  f.from_node_id, f.to_node_id
from public.cemetery_map_features f
join public.cemeteries c on c.id = f.cemetery_id
left join public.plots p on p.id = f.plot_id
left join public.rows r on r.id = coalesce(f.row_id, p.row_id)
left join public.sections s on s.id = coalesce(f.section_id, r.section_id)
where c.status = 'published'
  and (f.section_id is null or s.is_active)
  and (f.row_id is null or (r.is_active and s.is_active))
  and (f.plot_id is null or (p.archived_at is null and r.is_active and s.is_active));

grant select on public.public_cemetery_map_layouts, public.public_cemetery_map_features to anon, authenticated;

-- Append a plot reference only for memorials whose administrators enabled public
-- location. Keep all existing view columns in their original order for clients.
create or replace view public.public_memorials
with (security_invoker = false, security_barrier = true)
as
select
  dr.id as deceased_record_id,
  dr.public_slug,
  dr.public_name,
  dr.birth_year,
  dr.death_year,
  dr.short_biography,
  case when dr.show_location then c.id end as cemetery_id,
  case when dr.show_location then c.name end as cemetery_name,
  case when dr.show_location then c.slug end as cemetery_slug,
  case when dr.show_location then s.name end as section_name,
  case when dr.show_location then r.label end as row_label,
  case when dr.show_location then p.plot_number end as plot_number,
  case when dr.show_location then p.id end as plot_id
from public.deceased_records dr
join public.plots p on p.id = dr.plot_id
join public.rows r on r.id = p.row_id
join public.sections s on s.id = r.section_id
join public.cemeteries c on c.id = s.cemetery_id
where dr.status = 'published' and c.status = 'published'
  and s.is_active and r.is_active and p.archived_at is null;

-- Keep uploaded site plans private until their associated cemetery is published.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cemetery-layouts', 'cemetery-layouts', false, 26214400, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.is_cemetery_layout_admin_path(p_object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cemetery_id uuid;
begin
  if split_part(p_object_name, '/', 1) !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  v_cemetery_id := split_part(p_object_name, '/', 1)::uuid;
  return public.has_cemetery_admin(v_cemetery_id);
end;
$$;

create or replace function public.is_public_cemetery_layout_path(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.cemetery_map_layouts l
    join public.cemeteries c on c.id = l.cemetery_id
    where l.background_image_path = p_object_name and c.status = 'published'
  );
$$;

revoke all on function public.is_cemetery_layout_admin_path(text) from public, anon, authenticated;
revoke all on function public.is_public_cemetery_layout_path(text) from public, anon, authenticated;
grant execute on function public.is_cemetery_layout_admin_path(text) to authenticated;
grant execute on function public.is_public_cemetery_layout_path(text) to anon, authenticated;

create policy cemetery_layouts_public_read_published
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'cemetery-layouts'
    and (
      public.is_public_cemetery_layout_path(name)
      or (auth.role() = 'authenticated' and public.is_cemetery_layout_admin_path(name))
    )
  );
create policy cemetery_layouts_admin_insert
  on storage.objects for insert to authenticated
  with check (bucket_id = 'cemetery-layouts' and public.is_cemetery_layout_admin_path(name));
create policy cemetery_layouts_admin_update
  on storage.objects for update to authenticated
  using (bucket_id = 'cemetery-layouts' and public.is_cemetery_layout_admin_path(name))
  with check (bucket_id = 'cemetery-layouts' and public.is_cemetery_layout_admin_path(name));
create policy cemetery_layouts_admin_delete
  on storage.objects for delete to authenticated
  using (bucket_id = 'cemetery-layouts' and public.is_cemetery_layout_admin_path(name));

comment on table public.cemetery_map_layouts is
  'One persistent internal site-plan layout per cemetery; public reads are limited to published cemeteries.';
comment on table public.cemetery_map_features is
  'Map labels, entrance points, navigation nodes, and walkway connections linked to existing cemetery records.';
