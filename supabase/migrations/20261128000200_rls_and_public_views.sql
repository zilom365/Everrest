-- Authorization helpers. Roles are stored outside user-editable profile fields.
create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.platform_admins pa
    where pa.user_id = (select auth.uid())
  );
$$;

create or replace function public.has_cemetery_admin(p_cemetery_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_platform_admin()
    or exists (
      select 1
      from public.cemetery_memberships cm
      where cm.cemetery_id = p_cemetery_id
        and cm.user_id = (select auth.uid())
        and cm.role in ('owner'::public.staff_role, 'administrator'::public.staff_role)
    );
$$;

revoke all on function public.is_platform_admin() from public, anon, authenticated;
revoke all on function public.has_cemetery_admin(uuid) from public, anon, authenticated;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.has_cemetery_admin(uuid) to authenticated;

alter table public.user_profiles enable row level security;
alter table public.platform_admins enable row level security;
alter table public.cemetery_memberships enable row level security;
alter table public.cemeteries enable row level security;
alter table public.sections enable row level security;
alter table public.rows enable row level security;
alter table public.plots enable row level security;
alter table public.deceased_records enable row level security;
alter table public.deceased_private_details enable row level security;
alter table public.memorial_photos enable row level security;
alter table public.memory_journey enable row level security;
alter table public.qr_codes enable row level security;
alter table public.memorial_messages enable row level security;
alter table public.audit_logs enable row level security;

-- Profile access is self-only. The profile trigger creates rows; role grants are never user-editable.
create policy user_profiles_read_self_or_platform_admin
  on public.user_profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_platform_admin()));
create policy user_profiles_update_self
  on public.user_profiles for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy platform_admins_read_self
  on public.platform_admins for select to authenticated
  using (user_id = (select auth.uid()));

create policy memberships_read_self_or_admin
  on public.cemetery_memberships for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_cemetery_admin(cemetery_id)));
create policy memberships_platform_admin_insert
  on public.cemetery_memberships for insert to authenticated
  with check ((select public.is_platform_admin()));
create policy memberships_platform_admin_update
  on public.cemetery_memberships for update to authenticated
  using ((select public.is_platform_admin()))
  with check ((select public.is_platform_admin()));
create policy memberships_platform_admin_delete
  on public.cemetery_memberships for delete to authenticated
  using ((select public.is_platform_admin()));

create policy cemeteries_read_published
  on public.cemeteries for select to anon, authenticated
  using (status = 'published');
create policy cemeteries_read_admin
  on public.cemeteries for select to authenticated
  using ((select public.has_cemetery_admin(id)));
create policy cemeteries_insert_platform_admin
  on public.cemeteries for insert to authenticated
  with check ((select public.is_platform_admin()));
create policy cemeteries_update_admin
  on public.cemeteries for update to authenticated
  using ((select public.has_cemetery_admin(id)))
  with check ((select public.has_cemetery_admin(id)));
create policy cemeteries_delete_admin
  on public.cemeteries for delete to authenticated
  using ((select public.has_cemetery_admin(id)));

create policy sections_read_public
  on public.sections for select to anon, authenticated
  using (is_active and exists (
    select 1 from public.cemeteries c
    where c.id = sections.cemetery_id and c.status = 'published'
  ));
create policy sections_admin_all
  on public.sections for all to authenticated
  using ((select public.has_cemetery_admin(cemetery_id)))
  with check ((select public.has_cemetery_admin(cemetery_id)));

create policy rows_read_public
  on public.rows for select to anon, authenticated
  using (exists (
    select 1
    from public.sections s
    join public.cemeteries c on c.id = s.cemetery_id
    where s.id = rows.section_id and s.is_active and c.status = 'published'
  ));
create policy rows_admin_all
  on public.rows for all to authenticated
  using (exists (
    select 1 from public.sections s
    where s.id = rows.section_id and (select public.has_cemetery_admin(s.cemetery_id))
  ))
  with check (exists (
    select 1 from public.sections s
    where s.id = rows.section_id and (select public.has_cemetery_admin(s.cemetery_id))
  ));

create policy plots_read_public
  on public.plots for select to anon, authenticated
  using (exists (
    select 1
    from public.rows r
    join public.sections s on s.id = r.section_id
    join public.cemeteries c on c.id = s.cemetery_id
    where r.id = plots.row_id and s.is_active and c.status = 'published'
  ));
create policy plots_admin_all
  on public.plots for all to authenticated
  using (exists (
    select 1
    from public.rows r
    join public.sections s on s.id = r.section_id
    where r.id = plots.row_id and (select public.has_cemetery_admin(s.cemetery_id))
  ))
  with check (exists (
    select 1
    from public.rows r
    join public.sections s on s.id = r.section_id
    where r.id = plots.row_id and (select public.has_cemetery_admin(s.cemetery_id))
  ));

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
      where p.id = deceased_records.plot_id and s.is_active and c.status = 'published'
    )
  );
create policy deceased_records_admin_all
  on public.deceased_records for all to authenticated
  using (exists (
    select 1
    from public.plots p
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    where p.id = deceased_records.plot_id and (select public.has_cemetery_admin(s.cemetery_id))
  ))
  with check (exists (
    select 1
    from public.plots p
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    where p.id = deceased_records.plot_id and (select public.has_cemetery_admin(s.cemetery_id))
  ));

create policy deceased_private_details_admin_all
  on public.deceased_private_details for all to authenticated
  using (exists (
    select 1
    from public.deceased_records dr
    join public.plots p on p.id = dr.plot_id
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    where dr.id = deceased_private_details.deceased_record_id
      and (select public.has_cemetery_admin(s.cemetery_id))
  ))
  with check (exists (
    select 1
    from public.deceased_records dr
    join public.plots p on p.id = dr.plot_id
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    where dr.id = deceased_private_details.deceased_record_id
      and (select public.has_cemetery_admin(s.cemetery_id))
  ));

create policy memorial_photos_read_approved
  on public.memorial_photos for select to anon, authenticated
  using (
    approval_status = 'approved'
    and exists (
      select 1
      from public.deceased_records dr
      join public.plots p on p.id = dr.plot_id
      join public.rows r on r.id = p.row_id
      join public.sections s on s.id = r.section_id
      join public.cemeteries c on c.id = s.cemetery_id
      where dr.id = memorial_photos.deceased_record_id
        and dr.status = 'published' and c.status = 'published'
    )
  );
create policy memorial_photos_admin_all
  on public.memorial_photos for all to authenticated
  using (exists (
    select 1 from public.deceased_records dr
    join public.plots p on p.id = dr.plot_id
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    where dr.id = memorial_photos.deceased_record_id
      and (select public.has_cemetery_admin(s.cemetery_id))
  ))
  with check (exists (
    select 1 from public.deceased_records dr
    join public.plots p on p.id = dr.plot_id
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    where dr.id = memorial_photos.deceased_record_id
      and (select public.has_cemetery_admin(s.cemetery_id))
  ));

create policy memory_journey_read_public
  on public.memory_journey for select to anon, authenticated
  using (
    is_public
    and exists (
      select 1
      from public.deceased_records dr
      join public.plots p on p.id = dr.plot_id
      join public.rows r on r.id = p.row_id
      join public.sections s on s.id = r.section_id
      join public.cemeteries c on c.id = s.cemetery_id
      where dr.id = memory_journey.deceased_record_id
        and dr.status = 'published' and c.status = 'published' and s.is_active
    )
  );
create policy memory_journey_admin_all
  on public.memory_journey for all to authenticated
  using (exists (
    select 1 from public.deceased_records dr
    join public.plots p on p.id = dr.plot_id
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    where dr.id = memory_journey.deceased_record_id
      and (select public.has_cemetery_admin(s.cemetery_id))
  ))
  with check (exists (
    select 1 from public.deceased_records dr
    join public.plots p on p.id = dr.plot_id
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    where dr.id = memory_journey.deceased_record_id
      and (select public.has_cemetery_admin(s.cemetery_id))
  ));

create policy qr_codes_admin_all
  on public.qr_codes for all to authenticated
  using (exists (
    select 1 from public.deceased_records dr
    join public.plots p on p.id = dr.plot_id
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    where dr.id = qr_codes.deceased_record_id
      and (select public.has_cemetery_admin(s.cemetery_id))
  ))
  with check (exists (
    select 1 from public.deceased_records dr
    join public.plots p on p.id = dr.plot_id
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    where dr.id = qr_codes.deceased_record_id
      and (select public.has_cemetery_admin(s.cemetery_id))
  ));

create policy memorial_messages_read_approved
  on public.memorial_messages for select to anon, authenticated
  using (
    moderation_status = 'approved'
    and exists (
      select 1
      from public.deceased_records dr
      join public.plots p on p.id = dr.plot_id
      join public.rows r on r.id = p.row_id
      join public.sections s on s.id = r.section_id
      join public.cemeteries c on c.id = s.cemetery_id
      where dr.id = memorial_messages.deceased_record_id
        and dr.status = 'published' and c.status = 'published' and s.is_active
    )
  );
create policy memorial_messages_admin_all
  on public.memorial_messages for all to authenticated
  using (exists (
    select 1 from public.deceased_records dr
    join public.plots p on p.id = dr.plot_id
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    where dr.id = memorial_messages.deceased_record_id
      and (select public.has_cemetery_admin(s.cemetery_id))
  ))
  with check (exists (
    select 1 from public.deceased_records dr
    join public.plots p on p.id = dr.plot_id
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    where dr.id = memorial_messages.deceased_record_id
      and (select public.has_cemetery_admin(s.cemetery_id))
  ));

create policy audit_logs_read_admin
  on public.audit_logs for select to authenticated
  using ((select public.is_platform_admin()) or (select public.has_cemetery_admin(cemetery_id)));

-- Authenticated administrators can work with base records, but RLS scopes every row.
-- Remove Supabase/default PUBLIC grants first so column-level anonymous grants stay restrictive.
revoke all on
  public.user_profiles, public.platform_admins, public.cemetery_memberships, public.cemeteries,
  public.sections, public.rows, public.plots, public.deceased_records,
  public.deceased_private_details, public.memorial_photos, public.memory_journey,
  public.qr_codes, public.memorial_messages, public.audit_logs
  from public, anon;

grant select on public.user_profiles, public.platform_admins, public.cemetery_memberships to authenticated;
grant update (display_name, avatar_url) on public.user_profiles to authenticated;
grant select, insert, update, delete on
  public.cemetery_memberships, public.cemeteries, public.sections, public.rows, public.plots,
  public.deceased_records, public.deceased_private_details, public.memorial_photos,
  public.memory_journey, public.qr_codes, public.memorial_messages
  to authenticated;
grant select on public.audit_logs to authenticated;

-- Anonymous clients receive only explicitly public columns; RLS further limits the rows.
grant select (id, name, slug, description, city, region, country_code, latitude, longitude, map_image_path, status)
  on public.cemeteries to anon;
grant select (id, cemetery_id, name, code, description, sort_order, is_active)
  on public.sections to anon;
grant select (id, section_id, label, sort_order)
  on public.rows to anon;
grant select (id, row_id, plot_number, status, map_x, map_y)
  on public.plots to anon;
grant select (id, public_slug, public_name, birth_year, death_year, short_biography, status, show_location, published_at)
  on public.deceased_records to anon;
grant select (id, deceased_record_id, storage_path, caption, alt_text, approval_status, sort_order)
  on public.memorial_photos to anon;
grant select (id, deceased_record_id, title, description, occurred_on, is_public, sort_order)
  on public.memory_journey to anon;
grant select (id, deceased_record_id, author_display_name, message_text, moderation_status, created_at)
  on public.memorial_messages to anon;

-- security_invoker makes the view caller use the base-table grants and RLS policies too.
create or replace view public.public_cemeteries
with (security_invoker = true, security_barrier = true)
as
select id, name, slug, description, city, region, country_code, latitude, longitude, map_image_path
from public.cemeteries
where status = 'published';

create or replace view public.public_sections
with (security_invoker = true, security_barrier = true)
as
select s.id, s.cemetery_id, s.name, s.code, s.description, s.sort_order
from public.sections s
join public.cemeteries c on c.id = s.cemetery_id
where s.is_active and c.status = 'published';

create or replace view public.public_rows
with (security_invoker = true, security_barrier = true)
as
select r.id, r.section_id, r.label, r.sort_order
from public.rows r
join public.sections s on s.id = r.section_id
join public.cemeteries c on c.id = s.cemetery_id
where s.is_active and c.status = 'published';

create or replace view public.public_plots
with (security_invoker = true, security_barrier = true)
as
select p.id, p.row_id, p.plot_number, p.status, p.map_x, p.map_y
from public.plots p
join public.rows r on r.id = p.row_id
join public.sections s on s.id = r.section_id
join public.cemeteries c on c.id = s.cemetery_id
where s.is_active and c.status = 'published';

-- This one allowlisted view intentionally runs as its owner: anon cannot read plot_id directly,
-- and the view reveals plot details only when show_location is true. The barrier and explicit
-- publication filters keep the definer view's output narrowly scoped.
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
where dr.status = 'published' and c.status = 'published' and s.is_active;

create or replace view public.public_memorial_photos
with (security_invoker = true, security_barrier = true)
as
select mp.id, mp.deceased_record_id, mp.storage_path, mp.caption, mp.alt_text, mp.sort_order
from public.memorial_photos mp
join public.deceased_records dr on dr.id = mp.deceased_record_id
join public.plots p on p.id = dr.plot_id
join public.rows r on r.id = p.row_id
join public.sections s on s.id = r.section_id
join public.cemeteries c on c.id = s.cemetery_id
where mp.approval_status = 'approved'
  and dr.status = 'published'
  and c.status = 'published'
  and s.is_active;

create or replace view public.public_memory_journey
with (security_invoker = true, security_barrier = true)
as
select mj.id, mj.deceased_record_id, mj.title, mj.description, mj.occurred_on, mj.sort_order
from public.memory_journey mj
join public.deceased_records dr on dr.id = mj.deceased_record_id
join public.plots p on p.id = dr.plot_id
join public.rows r on r.id = p.row_id
join public.sections s on s.id = r.section_id
join public.cemeteries c on c.id = s.cemetery_id
where mj.is_public and dr.status = 'published' and c.status = 'published' and s.is_active;

create or replace view public.public_memorial_messages
with (security_invoker = true, security_barrier = true)
as
select mm.id, mm.deceased_record_id, mm.author_display_name, mm.message_text, mm.created_at
from public.memorial_messages mm
join public.deceased_records dr on dr.id = mm.deceased_record_id
join public.plots p on p.id = dr.plot_id
join public.rows r on r.id = p.row_id
join public.sections s on s.id = r.section_id
join public.cemeteries c on c.id = s.cemetery_id
where mm.moderation_status = 'approved'
  and dr.status = 'published'
  and c.status = 'published'
  and s.is_active;

grant select on
  public.public_cemeteries, public.public_sections, public.public_rows, public.public_plots,
  public.public_memorials, public.public_memorial_photos, public.public_memory_journey,
  public.public_memorial_messages
  to anon, authenticated;

comment on view public.public_memorials is
  'Published memorial fields only. Does not include exact dates, private details, or QR token hashes.';
