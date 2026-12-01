-- Phase 6: extend the existing deceased and photo records; do not duplicate
-- cemetery hierarchy or burial assignments.

alter table public.deceased_records
  add column if not exists archived_at timestamptz,
  add column if not exists show_birth_year boolean not null default true,
  add column if not exists show_death_year boolean not null default true,
  add column if not exists show_birth_date boolean not null default false,
  add column if not exists show_death_date boolean not null default false,
  add column if not exists show_burial_date boolean not null default false,
  add column if not exists show_place_of_birth boolean not null default false,
  add column if not exists show_biography boolean not null default true,
  add column if not exists show_personal_description boolean not null default true,
  add column if not exists show_photos boolean not null default true,
  add column if not exists show_memory_journey boolean not null default true,
  add column if not exists family_contributions_enabled boolean not null default true;

alter table public.deceased_private_details
  add column if not exists place_of_birth text check (place_of_birth is null or char_length(place_of_birth) <= 240),
  add column if not exists personal_description text check (personal_description is null or char_length(personal_description) <= 5000),
  add column if not exists burial_date date;

alter table public.memorial_photos
  add column if not exists is_profile boolean not null default false,
  add column if not exists photo_date date;

create unique index if not exists memorial_photos_one_profile_per_record_idx
  on public.memorial_photos (deceased_record_id) where is_profile;

alter table public.memory_journey
  alter column description drop not null,
  add column if not exists occurred_year smallint check (occurred_year is null or occurred_year between 1000 and 9999),
  add column if not exists photo_path text check (photo_path is null or photo_path !~ '(^/|\.\.|\\)'),
  add column if not exists photo_caption text check (photo_caption is null or char_length(photo_caption) <= 500),
  add column if not exists photo_alt_text text check (photo_alt_text is null or char_length(photo_alt_text) <= 300),
  add constraint memory_journey_one_date_format check (occurred_on is null or occurred_year is null);

create table public.memorial_family_permissions (
  id uuid primary key default gen_random_uuid(),
  deceased_record_id uuid not null references public.deceased_records (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (deceased_record_id, user_id)
);

create index memorial_family_permissions_user_record_idx
  on public.memorial_family_permissions (user_id, deceased_record_id);

create table public.memorial_contributions (
  id uuid primary key default gen_random_uuid(),
  deceased_record_id uuid not null references public.deceased_records (id) on delete cascade,
  contributor_user_id uuid not null references auth.users (id) on delete cascade,
  contribution_type text not null check (contribution_type in ('photo', 'biography', 'memory_event', 'memorial_message')),
  title text check (title is null or char_length(title) between 1 and 180),
  content_text text check (content_text is null or char_length(content_text) <= 5000),
  occurred_on date,
  occurred_year smallint check (occurred_year is null or occurred_year between 1000 and 9999),
  storage_path text check (storage_path is null or storage_path !~ '(^/|\.\.|\\)'),
  caption text check (caption is null or char_length(caption) <= 500),
  alt_text text check (alt_text is null or char_length(alt_text) <= 300),
  moderation_status text not null default 'pending' check (moderation_status in ('pending', 'approved', 'rejected')),
  moderated_by uuid references auth.users (id) on delete set null,
  moderated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (occurred_on is null or occurred_year is null),
  check (
    (moderation_status = 'pending' and moderated_at is null and moderated_by is null)
    or (moderation_status <> 'pending' and moderated_at is not null)
  ),
  check (
    (contribution_type = 'photo' and storage_path is not null and coalesce(char_length(trim(alt_text)), 0) > 0)
    or (contribution_type <> 'photo')
  ),
  check (
    (contribution_type = 'memory_event' and coalesce(char_length(trim(title)), 0) > 0)
    or (contribution_type <> 'memory_event')
  ),
  check (
    (contribution_type in ('biography', 'memory_event', 'memorial_message') and coalesce(char_length(trim(content_text)), 0) > 0)
    or (contribution_type not in ('biography', 'memory_event', 'memorial_message'))
  )
);

create index memorial_contributions_review_idx
  on public.memorial_contributions (moderation_status, created_at desc);
create index memorial_contributions_record_idx
  on public.memorial_contributions (deceased_record_id, contributor_user_id, created_at desc);

create trigger memorial_contributions_set_updated_at
  before update on public.memorial_contributions
  for each row execute function public.set_updated_at();

drop policy deceased_records_read_published on public.deceased_records;
create policy deceased_records_read_published
  on public.deceased_records for select to anon, authenticated
  using (
    status = 'published' and archived_at is null
    and exists (
      select 1 from public.plots p
      join public.rows r on r.id = p.row_id
      join public.sections s on s.id = r.section_id
      join public.cemeteries c on c.id = s.cemetery_id
      where p.id = deceased_records.plot_id and p.archived_at is null
        and r.is_active and s.is_active and c.status = 'published'
    )
  );

drop policy memorial_photos_read_approved on public.memorial_photos;
create policy memorial_photos_read_approved
  on public.memorial_photos for select to anon, authenticated
  using (
    approval_status = 'approved'
    and exists (
      select 1 from public.deceased_records dr
      join public.plots p on p.id = dr.plot_id
      join public.rows r on r.id = p.row_id
      join public.sections s on s.id = r.section_id
      join public.cemeteries c on c.id = s.cemetery_id
      where dr.id = memorial_photos.deceased_record_id
        and dr.status = 'published' and dr.archived_at is null and dr.show_photos
        and p.archived_at is null and r.is_active and s.is_active and c.status = 'published'
    )
  );

drop policy memory_journey_read_public on public.memory_journey;
create policy memory_journey_read_public
  on public.memory_journey for select to anon, authenticated
  using (
    is_public and exists (
      select 1 from public.deceased_records dr
      join public.plots p on p.id = dr.plot_id
      join public.rows r on r.id = p.row_id
      join public.sections s on s.id = r.section_id
      join public.cemeteries c on c.id = s.cemetery_id
      where dr.id = memory_journey.deceased_record_id
        and dr.status = 'published' and dr.archived_at is null and dr.show_memory_journey
        and p.archived_at is null and r.is_active and s.is_active and c.status = 'published'
    )
  );

drop policy memorial_messages_read_approved on public.memorial_messages;
create policy memorial_messages_read_approved
  on public.memorial_messages for select to anon, authenticated
  using (
    moderation_status = 'approved'
    and exists (
      select 1 from public.deceased_records dr
      join public.plots p on p.id = dr.plot_id
      join public.rows r on r.id = p.row_id
      join public.sections s on s.id = r.section_id
      join public.cemeteries c on c.id = s.cemetery_id
      where dr.id = memorial_messages.deceased_record_id and dr.status = 'published'
        and dr.archived_at is null and p.archived_at is null and r.is_active
        and s.is_active and c.status = 'published'
    )
  );

create or replace function public.can_manage_memorial(p_deceased_record_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.deceased_records dr
    join public.plots p on p.id = dr.plot_id
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    where dr.id = p_deceased_record_id
      and public.has_cemetery_admin(s.cemetery_id)
  );
$$;

create or replace function public.can_contribute_to_memorial(p_deceased_record_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_id = (select auth.uid())
    and exists (
      select 1 from public.memorial_family_permissions fp
      join public.deceased_records dr on dr.id = fp.deceased_record_id
      where fp.deceased_record_id = p_deceased_record_id
        and fp.user_id = p_user_id
        and dr.family_contributions_enabled
        and dr.archived_at is null
    );
$$;

revoke all on function public.can_manage_memorial(uuid) from public, anon;
revoke all on function public.can_contribute_to_memorial(uuid, uuid) from public, anon;
grant execute on function public.can_manage_memorial(uuid) to authenticated;
grant execute on function public.can_contribute_to_memorial(uuid, uuid) to authenticated;

alter table public.memorial_family_permissions enable row level security;
alter table public.memorial_contributions enable row level security;

create policy memorial_family_permissions_read_own
  on public.memorial_family_permissions for select to authenticated
  using (user_id = (select auth.uid()));
create policy memorial_family_permissions_manage_admin
  on public.memorial_family_permissions for all to authenticated
  using (public.can_manage_memorial(deceased_record_id))
  with check (public.can_manage_memorial(deceased_record_id));
create policy memorial_family_permissions_revoke_self
  on public.memorial_family_permissions for delete to authenticated
  using (user_id = (select auth.uid()));

create policy memorial_contributions_read_own
  on public.memorial_contributions for select to authenticated
  using (contributor_user_id = (select auth.uid()));
create policy memorial_contributions_admin_all
  on public.memorial_contributions for all to authenticated
  using (public.can_manage_memorial(deceased_record_id))
  with check (public.can_manage_memorial(deceased_record_id));
create policy memorial_contributions_insert_authorized_family
  on public.memorial_contributions for insert to authenticated
  with check (
    contributor_user_id = (select auth.uid())
    and moderation_status = 'pending'
    and moderated_by is null and moderated_at is null
    and public.can_contribute_to_memorial(deceased_record_id, (select auth.uid()))
  );

revoke all on public.memorial_family_permissions, public.memorial_contributions from public, anon;
grant select, delete on public.memorial_family_permissions to authenticated;
grant select on public.memorial_contributions to authenticated;
grant insert (
  deceased_record_id, contributor_user_id, contribution_type, title, content_text,
  occurred_on, occurred_year, storage_path, caption, alt_text
) on public.memorial_contributions to authenticated;

create or replace function public.grant_memorial_family_access(p_deceased_record_id uuid, p_email text)
returns table(permission_id uuid, member_user_id uuid, member_email text, display_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_permission_id uuid;
begin
  if not public.can_manage_memorial(p_deceased_record_id) then
    raise exception 'You are not authorized to manage this memorial.' using errcode = '42501';
  end if;
  if p_email is null or char_length(trim(p_email)) < 3 then
    raise exception 'Enter the family member account email.' using errcode = '22023';
  end if;
  select u.id into v_user_id from auth.users u where lower(u.email) = lower(trim(p_email)) limit 1;
  if v_user_id is null then
    raise exception 'No registered account matches that email. Ask the family member to create an account first.' using errcode = 'P0002';
  end if;
  insert into public.memorial_family_permissions (deceased_record_id, user_id, granted_by)
  values (p_deceased_record_id, v_user_id, (select auth.uid()))
  on conflict (deceased_record_id, user_id) do update set granted_by = excluded.granted_by
  returning id into v_permission_id;
  return query
    select v_permission_id, u.id, u.email::text, up.display_name
    from auth.users u left join public.user_profiles up on up.user_id = u.id
    where u.id = v_user_id;
end;
$$;

create or replace function public.list_memorial_family_access(p_deceased_record_id uuid)
returns table(permission_id uuid, member_user_id uuid, member_email text, display_name text, granted_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.can_manage_memorial(p_deceased_record_id) then
    raise exception 'You are not authorized to manage this memorial.' using errcode = '42501';
  end if;
  return query
    select fp.id, u.id, u.email::text, up.display_name, fp.created_at
    from public.memorial_family_permissions fp
    join auth.users u on u.id = fp.user_id
    left join public.user_profiles up on up.user_id = u.id
    where fp.deceased_record_id = p_deceased_record_id
    order by fp.created_at;
end;
$$;

create or replace function public.review_memorial_contribution(p_contribution_id uuid, p_decision text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.memorial_contributions%rowtype;
  v_display_name text;
  v_sort_order integer;
begin
  if p_decision not in ('approved', 'rejected') then
    raise exception 'Decision must be approved or rejected.' using errcode = '22023';
  end if;
  select * into v_item from public.memorial_contributions where id = p_contribution_id for update;
  if not found then raise exception 'Contribution not found.' using errcode = 'P0002'; end if;
  if not public.can_manage_memorial(v_item.deceased_record_id) then
    raise exception 'You are not authorized to review this contribution.' using errcode = '42501';
  end if;
  if v_item.moderation_status <> 'pending' then
    raise exception 'This contribution has already been reviewed.' using errcode = '22023';
  end if;
  if p_decision = 'approved' then
    if v_item.contribution_type = 'photo' then
      insert into public.memorial_photos (deceased_record_id, storage_path, caption, alt_text, approval_status, uploaded_by)
      values (v_item.deceased_record_id, v_item.storage_path, v_item.caption, v_item.alt_text, 'approved', v_item.contributor_user_id);
    elsif v_item.contribution_type = 'biography' then
      update public.deceased_records set short_biography = v_item.content_text where id = v_item.deceased_record_id;
    elsif v_item.contribution_type = 'memory_event' then
      select coalesce(max(sort_order), 0) + 1 into v_sort_order from public.memory_journey where deceased_record_id = v_item.deceased_record_id;
      insert into public.memory_journey (deceased_record_id, title, description, occurred_on, occurred_year, is_public, sort_order, photo_path, photo_caption, photo_alt_text)
      values (v_item.deceased_record_id, v_item.title, v_item.content_text, v_item.occurred_on, v_item.occurred_year, true, v_sort_order, v_item.storage_path, v_item.caption, v_item.alt_text);
    elsif v_item.contribution_type = 'memorial_message' then
      select coalesce(nullif(trim(up.display_name), ''), nullif(u.email, ''), 'Family member') into v_display_name
      from auth.users u left join public.user_profiles up on up.user_id = u.id where u.id = v_item.contributor_user_id;
      insert into public.memorial_messages (deceased_record_id, author_display_name, message_text, moderation_status, moderated_by, moderated_at)
      values (v_item.deceased_record_id, v_display_name, v_item.content_text, 'approved', (select auth.uid()), now());
    end if;
  end if;
  update public.memorial_contributions
    set moderation_status = p_decision, moderated_by = (select auth.uid()), moderated_at = now()
    where id = p_contribution_id;
  return p_decision;
end;
$$;

revoke all on function public.grant_memorial_family_access(uuid, text) from public, anon;
revoke all on function public.list_memorial_family_access(uuid) from public, anon;
revoke all on function public.review_memorial_contribution(uuid, text) from public, anon;
grant execute on function public.grant_memorial_family_access(uuid, text) to authenticated;
grant execute on function public.list_memorial_family_access(uuid) to authenticated;
grant execute on function public.review_memorial_contribution(uuid, text) to authenticated;

-- Families upload into the existing private bucket. Their path is scoped to
-- the memorial and their own auth UUID; the object remains private until review.
create or replace function public.can_upload_memorial_photo_path(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when split_part(p_object_name, '/', 1) !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then false
    else public.can_manage_memorial(split_part(p_object_name, '/', 1)::uuid)
      or (
        split_part(p_object_name, '/', 2) = (select auth.uid())::text
        and public.can_contribute_to_memorial(split_part(p_object_name, '/', 1)::uuid, (select auth.uid()))
      )
  end;
$$;

create or replace function public.is_public_memorial_photo(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memorial_photos mp
    join public.deceased_records dr on dr.id = mp.deceased_record_id
    join public.plots p on p.id = dr.plot_id
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    join public.cemeteries c on c.id = s.cemetery_id
    where mp.storage_path = p_object_name and mp.approval_status = 'approved'
      and dr.status = 'published' and dr.archived_at is null and dr.show_photos
      and s.is_active and r.is_active and p.archived_at is null and c.status = 'published'
  ) or exists (
    select 1 from public.memory_journey mj
    join public.deceased_records dr on dr.id = mj.deceased_record_id
    join public.plots p on p.id = dr.plot_id
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    join public.cemeteries c on c.id = s.cemetery_id
    where mj.photo_path = p_object_name and mj.is_public
      and dr.status = 'published' and dr.archived_at is null and dr.show_memory_journey
      and s.is_active and r.is_active and p.archived_at is null and c.status = 'published'
  );
$$;

create or replace function public.can_view_pending_family_photo(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memorial_contributions mc
    where mc.storage_path = p_object_name
      and mc.contributor_user_id = (select auth.uid())
      and mc.moderation_status = 'pending'
  );
$$;

revoke all on function public.can_upload_memorial_photo_path(text) from public, anon;
revoke all on function public.can_view_pending_family_photo(text) from public, anon;
grant execute on function public.can_upload_memorial_photo_path(text) to authenticated;
grant execute on function public.can_view_pending_family_photo(text) to authenticated;

drop policy memorial_photos_public_or_admin_read on storage.objects;
create policy memorial_photos_public_or_admin_or_family_read
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'memorial-photos'
    and (
      public.is_public_memorial_photo(name)
      or public.is_admin_for_memorial_photo_path(name)
      or (select public.can_view_pending_family_photo(name))
    )
  );

create policy memorial_photos_authorized_family_upload
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'memorial-photos'
    and split_part(name, '/', 2) = (select auth.uid())::text
    and (select public.can_upload_memorial_photo_path(name))
  );

-- Public view is an explicit field allowlist. Exact dates and private narrative
-- fields are included only when the memorial administrator opted in per field.
create or replace view public.public_memorials
with (security_invoker = false, security_barrier = true)
as
select
  dr.id as deceased_record_id,
  dr.public_slug,
  dr.public_name,
  case when dr.show_birth_year then dr.birth_year end as birth_year,
  case when dr.show_death_year then dr.death_year end as death_year,
  case when dr.show_biography then dr.short_biography end as short_biography,
  case when dr.show_location then c.id end as cemetery_id,
  case when dr.show_location then c.name end as cemetery_name,
  case when dr.show_location then c.slug end as cemetery_slug,
  case when dr.show_location then s.name end as section_name,
  case when dr.show_location then r.label end as row_label,
  case when dr.show_location then p.plot_number end as plot_number,
  case when dr.show_location then p.id end as plot_id,
  case when dr.show_birth_date then dp.date_of_birth end as date_of_birth,
  case when dr.show_death_date then dp.date_of_death end as date_of_death,
  case when dr.show_burial_date then dp.burial_date end as burial_date,
  case when dr.show_place_of_birth then dp.place_of_birth end as place_of_birth,
  case when dr.show_personal_description then dp.personal_description end as personal_description,
  dr.show_photos,
  dr.show_memory_journey,
  dr.family_contributions_enabled
from public.deceased_records dr
left join public.deceased_private_details dp on dp.deceased_record_id = dr.id
join public.plots p on p.id = dr.plot_id
join public.rows r on r.id = p.row_id
join public.sections s on s.id = r.section_id
join public.cemeteries c on c.id = s.cemetery_id
where dr.status = 'published' and dr.archived_at is null
  and c.status = 'published' and s.is_active and r.is_active and p.archived_at is null;

create or replace view public.public_memorial_photos
with (security_invoker = true, security_barrier = true)
as
select mp.id, mp.deceased_record_id, mp.storage_path, mp.caption, mp.alt_text, mp.sort_order, mp.is_profile, mp.photo_date
from public.memorial_photos mp
join public.deceased_records dr on dr.id = mp.deceased_record_id
join public.plots p on p.id = dr.plot_id
join public.rows r on r.id = p.row_id
join public.sections s on s.id = r.section_id
join public.cemeteries c on c.id = s.cemetery_id
where mp.approval_status = 'approved' and dr.status = 'published' and dr.archived_at is null
  and dr.show_photos and c.status = 'published' and s.is_active and r.is_active and p.archived_at is null;

create or replace view public.public_memory_journey
with (security_invoker = true, security_barrier = true)
as
select mj.id, mj.deceased_record_id, mj.title, mj.description, mj.occurred_on, mj.sort_order,
  mj.occurred_year, mj.photo_path, mj.photo_caption, mj.photo_alt_text
from public.memory_journey mj
join public.deceased_records dr on dr.id = mj.deceased_record_id
join public.plots p on p.id = dr.plot_id
join public.rows r on r.id = p.row_id
join public.sections s on s.id = r.section_id
join public.cemeteries c on c.id = s.cemetery_id
where mj.is_public and dr.status = 'published' and dr.archived_at is null
  and dr.show_memory_journey and c.status = 'published' and s.is_active and r.is_active and p.archived_at is null;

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
where mm.approval_status = 'approved' and dr.status = 'published' and dr.archived_at is null
  and s.is_active and r.is_active and p.archived_at is null and c.status = 'published';

grant select (id, deceased_record_id, storage_path, caption, alt_text, approval_status, sort_order, is_profile, photo_date)
  on public.memorial_photos to anon;
grant select (id, deceased_record_id, title, description, occurred_on, is_public, sort_order, occurred_year, photo_path, photo_caption, photo_alt_text)
  on public.memory_journey to anon;
grant select on public.public_memorials, public.public_memorial_photos, public.public_memory_journey to anon, authenticated;
grant select, insert, update, delete on public.memorial_family_permissions to authenticated;

comment on table public.memorial_family_permissions is
  'Explicit administrator-granted access for a family account to submit moderated contributions to one memorial.';
comment on table public.memorial_contributions is
  'Family suggestions remain private and pending until an authorized cemetery administrator reviews them.';
