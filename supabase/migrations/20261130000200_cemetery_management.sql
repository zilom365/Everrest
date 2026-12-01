-- EverRest Phase 4: extend the existing cemetery hierarchy and preserve its FKs.
-- deceased_records.plot_id remains the single source of truth for occupancy.

alter table public.cemeteries
  add column country_name text,
  add column contact_phone text,
  add column contact_email text,
  add column contact_is_public boolean not null default false,
  add column cover_image_url text,
  add column opening_hours text;

alter table public.cemeteries
  add constraint cemeteries_country_name_length
    check (country_name is null or char_length(trim(country_name)) between 2 and 100),
  add constraint cemeteries_contact_email_format
    check (contact_email is null or contact_email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  add constraint cemeteries_cover_image_url_format
    check (cover_image_url is null or cover_image_url ~* '^https?://');

alter table public.rows
  add column code text,
  add column description text,
  add column is_active boolean not null default true;

update public.rows set code = trim(label) where code is null;
alter table public.rows alter column code set not null;
alter table public.rows
  add constraint rows_code_length check (char_length(trim(code)) between 1 and 40);
alter table public.rows
  add constraint rows_code_trimmed check (code = trim(code));

alter table public.plots
  add column plot_code text,
  add column archived_at timestamptz;

update public.plots set plot_code = trim(plot_number) where plot_code is null;
alter table public.plots alter column plot_code set not null;
alter table public.plots
  add constraint plots_code_length check (char_length(trim(plot_code)) between 1 and 40);
alter table public.plots
  add constraint plots_code_trimmed check (plot_code = trim(plot_code));

create unique index rows_section_code_lower_unique_idx
  on public.rows (section_id, lower(code));
create unique index plots_row_code_lower_unique_idx
  on public.plots (row_id, lower(plot_code));
create index cemeteries_name_lower_idx on public.cemeteries (lower(name));
create index cemeteries_location_status_idx on public.cemeteries (country_code, city, status);
create index rows_active_section_idx on public.rows (section_id, is_active, sort_order);
create index plots_active_status_idx on public.plots (archived_at, status, row_id);

-- Keep assignments on the existing deceased_records.plot_id FK and enforce
-- availability when assigning or moving a deceased record.
create or replace function public.check_plot_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.plot_status;
  v_archived_at timestamptz;
  v_row_active boolean;
  v_section_active boolean;
  v_cemetery_status public.cemetery_status;
begin
  select p.status, p.archived_at, r.is_active, s.is_active, c.status
    into v_status, v_archived_at, v_row_active, v_section_active, v_cemetery_status
  from public.plots p
  join public.rows r on r.id = p.row_id
  join public.sections s on s.id = r.section_id
  join public.cemeteries c on c.id = s.cemetery_id
  where p.id = new.plot_id
  for update;

  if not found then
    raise exception 'The selected plot does not exist.' using errcode = '23503';
  end if;
  if v_archived_at is not null then
    raise exception 'An archived plot cannot receive a deceased record.' using errcode = '23514';
  end if;
  if not v_row_active or not v_section_active or v_cemetery_status = 'archived'::public.cemetery_status then
    raise exception 'A plot in an archived hierarchy cannot receive a deceased record.' using errcode = '23514';
  end if;
  if v_status in ('reserved'::public.plot_status, 'unavailable'::public.plot_status) then
    raise exception 'A reserved or maintenance plot cannot receive a deceased record.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.check_plot_assignment() from public, anon, authenticated;
create trigger deceased_records_plot_assignment_check
  before insert or update of plot_id on public.deceased_records
  for each row execute function public.check_plot_assignment();

-- A plot cannot be occupied without a record or reserved/under maintenance
-- while occupied. Capacity is checked under a row lock by the Phase 2 trigger.
create or replace function public.validate_plot_state()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_occupancy integer;
begin
  select count(*) into v_occupancy
  from public.deceased_records dr
  where dr.plot_id = new.id;

  if v_occupancy > new.capacity then
    raise exception 'Plot capacity cannot be lower than its current occupancy.' using errcode = '23514';
  end if;
  if new.archived_at is not null and v_occupancy > 0 then
    raise exception 'A plot with deceased records cannot be archived.' using errcode = '23514';
  end if;
  if v_occupancy > 0 and new.status in ('reserved'::public.plot_status, 'unavailable'::public.plot_status) then
    raise exception 'An occupied plot cannot be reserved or placed under maintenance.' using errcode = '23514';
  end if;
  if v_occupancy > 0 then
    new.status := 'occupied'::public.plot_status;
  elsif new.status = 'occupied'::public.plot_status then
    raise exception 'A plot without deceased records cannot be marked occupied.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.validate_plot_state() from public, anon, authenticated;
create trigger plots_validate_state
  before insert or update of status, capacity, archived_at on public.plots
  for each row execute function public.validate_plot_state();

create or replace function public.sync_plot_occupancy_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_remaining integer;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    if tg_op = 'DELETE' or old.plot_id is distinct from new.plot_id then
      select count(*) into v_remaining
      from public.deceased_records dr
      where dr.plot_id = old.plot_id;

      if v_remaining = 0 then
        update public.plots
        set status = 'available'::public.plot_status
        where id = old.plot_id and status = 'occupied'::public.plot_status;
      end if;
    end if;
  end if;

  if tg_op <> 'DELETE' then
    update public.plots
    set status = 'occupied'::public.plot_status
    where id = new.plot_id and status <> 'occupied'::public.plot_status;
    return new;
  end if;
  return old;
end;
$$;
revoke all on function public.sync_plot_occupancy_status() from public, anon, authenticated;
create trigger deceased_records_sync_plot_status
  after insert or update of plot_id or delete on public.deceased_records
  for each row execute function public.sync_plot_occupancy_status();

-- Normalize any legacy status values before the state guard is used by admins.
update public.plots p set status = 'occupied'::public.plot_status
where exists (select 1 from public.deceased_records dr where dr.plot_id = p.id)
  and p.status <> 'occupied'::public.plot_status;
update public.plots p set status = 'available'::public.plot_status
where p.status = 'occupied'::public.plot_status
  and not exists (select 1 from public.deceased_records dr where dr.plot_id = p.id);

-- Archive state must also hide rows, plots, and their memorials from direct
-- public table reads. Existing admin policies remain available to managers.
drop policy rows_read_public on public.rows;
create policy rows_read_public
  on public.rows for select to anon, authenticated
  using (
    is_active and exists (
      select 1
      from public.sections s
      join public.cemeteries c on c.id = s.cemetery_id
      where s.id = rows.section_id and s.is_active and c.status = 'published'
    )
  );

drop policy plots_read_public on public.plots;
create policy plots_read_public
  on public.plots for select to anon, authenticated
  using (
    archived_at is null and exists (
      select 1
      from public.rows r
      join public.sections s on s.id = r.section_id
      join public.cemeteries c on c.id = s.cemetery_id
      where r.id = plots.row_id and r.is_active and s.is_active and c.status = 'published'
    )
  );

drop policy deceased_records_read_published on public.deceased_records;
create policy deceased_records_read_published
  on public.deceased_records for select to anon, authenticated
  using (
    status = 'published'
    and exists (
      select 1
      from public.plots p
      join public.rows r on r.id = p.row_id
      join public.sections s on s.id = r.section_id
      join public.cemeteries c on c.id = s.cemetery_id
      where p.id = deceased_records.plot_id
        and p.archived_at is null and r.is_active and s.is_active and c.status = 'published'
    )
  );

-- Public access remains allowlisted and publication-gated. Contact details are
-- omitted unless a cemetery administrator explicitly marks them public.
create or replace view public.public_cemeteries
with (security_invoker = false, security_barrier = true)
as
select
  c.id, c.name, c.slug, c.description, c.city, c.region, c.country_code,
  c.latitude, c.longitude, c.map_image_path,
  c.street_address, c.postal_code, c.country_name, c.cover_image_url,
  c.opening_hours,
  case when c.contact_is_public then c.contact_phone end as contact_phone,
  case when c.contact_is_public then c.contact_email end as contact_email
from public.cemeteries c
where c.status = 'published';

create or replace view public.public_rows
with (security_invoker = true, security_barrier = true)
as
select r.id, r.section_id, r.label, r.sort_order
from public.rows r
join public.sections s on s.id = r.section_id
join public.cemeteries c on c.id = s.cemetery_id
where r.is_active and s.is_active and c.status = 'published';

create or replace view public.public_plots
with (security_invoker = true, security_barrier = true)
as
select p.id, p.row_id, p.plot_number, p.status, p.map_x, p.map_y
from public.plots p
join public.rows r on r.id = p.row_id
join public.sections s on s.id = r.section_id
join public.cemeteries c on c.id = s.cemetery_id
where p.archived_at is null and r.is_active and s.is_active and c.status = 'published';

-- These two views run with owner privileges, so keep their publication and
-- archive filters explicit instead of relying on caller RLS.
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
  case when dr.show_location then p.plot_number end as plot_number
from public.deceased_records dr
join public.plots p on p.id = dr.plot_id
join public.rows r on r.id = p.row_id
join public.sections s on s.id = r.section_id
join public.cemeteries c on c.id = s.cemetery_id
where dr.status = 'published' and c.status = 'published'
  and s.is_active and r.is_active and p.archived_at is null;

create or replace view public.public_memorial_media
with (security_invoker = false, security_barrier = true)
as
select mm.id, mm.deceased_record_id, mm.media_kind, mm.title, mm.description, mm.sort_order
from public.memorial_media mm
join public.deceased_records dr on dr.id = mm.deceased_record_id
join public.plots p on p.id = dr.plot_id
join public.rows r on r.id = p.row_id
join public.sections s on s.id = r.section_id
join public.cemeteries c on c.id = s.cemetery_id
where mm.approval_status = 'approved' and dr.status = 'published'
  and s.is_active and r.is_active and p.archived_at is null and c.status = 'published';

-- The allowlisted cemetery view runs with its owner privileges so private
-- contact columns never need to be granted directly to anonymous clients.
grant select (archived_at) on public.plots to anon;
grant select on public.public_cemeteries, public.public_rows, public.public_plots to anon, authenticated;

-- security_invoker keeps counts within the caller's authorized RLS visibility.
create or replace view public.admin_cemetery_statistics
with (security_invoker = true, security_barrier = true)
as
select
  (select count(*) from public.cemeteries) as total_cemeteries,
  (select count(*) from public.sections) as total_sections,
  (select count(*) from public.rows) as total_rows,
  (select count(*) from public.plots where archived_at is null) as total_plots,
  (select count(*) from public.plots where archived_at is null and status = 'available'::public.plot_status) as available_plots,
  (select count(*) from public.plots where archived_at is null and status = 'reserved'::public.plot_status) as reserved_plots,
  (select count(*) from public.plots where archived_at is null and status = 'occupied'::public.plot_status) as occupied_plots,
  (select count(*) from public.plots where archived_at is null and status = 'unavailable'::public.plot_status) as maintenance_plots;
grant select on public.admin_cemetery_statistics to authenticated;

create or replace view public.admin_plot_occupancy
with (security_invoker = true, security_barrier = true)
as
select p.id as plot_id, count(dr.id)::integer as current_occupancy
from public.plots p
left join public.deceased_records dr on dr.plot_id = p.id
group by p.id;
grant select on public.admin_plot_occupancy to authenticated;
