-- EverRest Phase 2: relational foundation.
-- Apply through the Supabase SQL Editor after creating a project.

create type public.cemetery_status as enum ('draft', 'published', 'archived');
create type public.plot_status as enum ('available', 'reserved', 'occupied', 'unavailable');
create type public.memorial_status as enum ('draft', 'published', 'unpublished');
create type public.photo_approval_status as enum ('pending', 'approved', 'rejected');
create type public.message_moderation_status as enum ('pending', 'approved', 'rejected');
create type public.staff_role as enum ('owner', 'administrator', 'staff');

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.user_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(trim(display_name)) between 1 and 120),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Platform admins provision cemetery owners and administrators. Users cannot grant themselves a role.
create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.cemeteries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 180),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  street_address text,
  city text,
  region text,
  postal_code text,
  country_code char(2),
  latitude numeric(9, 6) check (latitude is null or latitude between -90 and 90),
  longitude numeric(9, 6) check (longitude is null or longitude between -180 and 180),
  map_image_path text,
  status public.cemetery_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.cemetery_memberships (
  cemetery_id uuid not null references public.cemeteries (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.staff_role not null default 'staff',
  created_at timestamptz not null default now(),
  primary key (cemetery_id, user_id)
);

create table public.sections (
  id uuid primary key default gen_random_uuid(),
  cemetery_id uuid not null references public.cemeteries (id) on delete restrict,
  name text not null check (char_length(trim(name)) between 1 and 120),
  code text not null check (char_length(trim(code)) between 1 and 40),
  description text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cemetery_id, code)
);

create table public.rows (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.sections (id) on delete restrict,
  label text not null check (char_length(trim(label)) between 1 and 40),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (section_id, label)
);

create table public.plots (
  id uuid primary key default gen_random_uuid(),
  row_id uuid not null references public.rows (id) on delete restrict,
  plot_number text not null check (char_length(trim(plot_number)) between 1 and 40),
  status public.plot_status not null default 'available',
  capacity smallint not null default 1 check (capacity between 1 and 20),
  map_x numeric(7, 6) check (map_x is null or map_x between 0 and 1),
  map_y numeric(7, 6) check (map_y is null or map_y between 0 and 1),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (row_id, plot_number)
);

-- Only explicitly approved display fields live here. Exact dates, legal names, and family notes are private.
create table public.deceased_records (
  id uuid primary key default gen_random_uuid(),
  plot_id uuid not null references public.plots (id) on delete restrict,
  public_slug text not null unique check (public_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  public_name text check (public_name is null or char_length(trim(public_name)) between 1 and 160),
  birth_year smallint check (birth_year is null or birth_year between 1000 and 9999),
  death_year smallint check (death_year is null or death_year between 1000 and 9999),
  short_biography text check (short_biography is null or char_length(short_biography) <= 5000),
  status public.memorial_status not null default 'draft',
  show_location boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (birth_year is null or death_year is null or birth_year <= death_year),
  check (status <> 'published' or (published_at is not null and public_name is not null))
);

create table public.deceased_private_details (
  deceased_record_id uuid primary key references public.deceased_records (id) on delete cascade,
  legal_first_name text,
  legal_middle_name text,
  legal_last_name text,
  date_of_birth date,
  date_of_death date,
  family_contact_name text,
  family_contact_email text,
  private_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (date_of_birth is null or date_of_death is null or date_of_birth <= date_of_death)
);

create table public.memorial_photos (
  id uuid primary key default gen_random_uuid(),
  deceased_record_id uuid not null references public.deceased_records (id) on delete cascade,
  storage_path text not null unique check (storage_path !~ '(^/|\.\.|\\)'),
  caption text check (caption is null or char_length(caption) <= 500),
  alt_text text check (alt_text is null or char_length(alt_text) <= 300),
  approval_status public.photo_approval_status not null default 'pending',
  sort_order integer not null default 0,
  uploaded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (approval_status <> 'approved' or coalesce(char_length(trim(alt_text)), 0) > 0)
);

create table public.memory_journey (
  id uuid primary key default gen_random_uuid(),
  deceased_record_id uuid not null references public.deceased_records (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 180),
  description text not null check (char_length(trim(description)) between 1 and 5000),
  occurred_on date,
  is_public boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The QR token is stored only as a SHA-256 hash. A QR URL must never grant access to private details.
create table public.qr_codes (
  id uuid primary key default gen_random_uuid(),
  deceased_record_id uuid not null references public.deceased_records (id) on delete cascade,
  token_hash bytea not null unique check (octet_length(token_hash) = 32),
  is_active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (deceased_record_id, id),
  check ((is_active and revoked_at is null) or (not is_active and revoked_at is not null))
);

create unique index qr_codes_one_active_per_memorial
  on public.qr_codes (deceased_record_id)
  where is_active;

create table public.memorial_messages (
  id uuid primary key default gen_random_uuid(),
  deceased_record_id uuid not null references public.deceased_records (id) on delete cascade,
  author_display_name text not null check (char_length(trim(author_display_name)) between 1 and 120),
  message_text text not null check (char_length(trim(message_text)) between 1 and 2000),
  moderation_status public.message_moderation_status not null default 'pending',
  moderated_by uuid references auth.users (id) on delete set null,
  moderated_at timestamptz,
  created_at timestamptz not null default now(),
  check (
    (moderation_status = 'pending' and moderated_at is null and moderated_by is null)
    or (moderation_status <> 'pending' and moderated_at is not null)
  )
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  cemetery_id uuid references public.cemeteries (id) on delete set null,
  actor_user_id uuid references auth.users (id) on delete set null,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  entity_type text not null,
  entity_id uuid,
  created_at timestamptz not null default now()
);

create index sections_cemetery_sort_idx on public.sections (cemetery_id, sort_order, name);
create index rows_section_sort_idx on public.rows (section_id, sort_order, label);
create index plots_row_status_idx on public.plots (row_id, status, plot_number);
create index deceased_records_plot_idx on public.deceased_records (plot_id);
create index deceased_records_public_search_idx on public.deceased_records (public_name) where status = 'published';
create index memorial_photos_record_approval_idx on public.memorial_photos (deceased_record_id, approval_status, sort_order);
create index memory_journey_record_public_idx on public.memory_journey (deceased_record_id, is_public, sort_order);
create index qr_codes_record_active_idx on public.qr_codes (deceased_record_id, is_active);
create index memorial_messages_record_moderation_idx on public.memorial_messages (deceased_record_id, moderation_status, created_at);
create index cemetery_memberships_user_role_idx on public.cemetery_memberships (user_id, role);
create index audit_logs_cemetery_created_idx on public.audit_logs (cemetery_id, created_at desc);

-- Fail closed during setup if migrations are applied one at a time.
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

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profiles (user_id, display_name)
  values (new.id, nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

create or replace function public.enforce_plot_capacity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  plot_capacity smallint;
  existing_count integer;
begin
  select p.capacity into plot_capacity
  from public.plots p
  where p.id = new.plot_id
  for update;

  if plot_capacity is null then
    raise exception 'The selected plot does not exist.' using errcode = '23503';
  end if;

  select count(*) into existing_count
  from public.deceased_records dr
  where dr.plot_id = new.plot_id
    and dr.id <> new.id;

  if existing_count >= plot_capacity then
    raise exception 'This plot has reached its configured capacity.' using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger deceased_records_capacity_check
  before insert or update of plot_id on public.deceased_records
  for each row execute function public.enforce_plot_capacity();
revoke all on function public.enforce_plot_capacity() from public, anon, authenticated;

create or replace function public.capture_audit_log()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  affected_row jsonb;
  affected_id uuid;
  affected_cemetery_id uuid;
  deceased_id uuid;
  selected_plot_id uuid;
  selected_row_id uuid;
  selected_section_id uuid;
begin
  if tg_op = 'DELETE' then
    affected_row := to_jsonb(old);
  else
    affected_row := to_jsonb(new);
  end if;

  affected_id := coalesce(
    nullif(affected_row ->> 'id', '')::uuid,
    nullif(affected_row ->> 'user_id', '')::uuid,
    nullif(affected_row ->> 'deceased_record_id', '')::uuid
  );

  if tg_op = 'DELETE' and tg_table_name = 'cemeteries' then
    -- Preserve the event without pointing at the row being removed.
    affected_cemetery_id := null;
  elsif tg_table_name = 'cemeteries' then
    affected_cemetery_id := affected_id;
  elsif affected_row ? 'cemetery_id' then
    affected_cemetery_id := nullif(affected_row ->> 'cemetery_id', '')::uuid;
  else
    deceased_id := nullif(affected_row ->> 'deceased_record_id', '')::uuid;
    if tg_table_name = 'deceased_records' then
      deceased_id := affected_id;
      selected_plot_id := nullif(affected_row ->> 'plot_id', '')::uuid;
    elsif tg_table_name = 'plots' then
      selected_row_id := nullif(affected_row ->> 'row_id', '')::uuid;
    elsif tg_table_name = 'rows' then
      selected_section_id := nullif(affected_row ->> 'section_id', '')::uuid;
    elsif tg_table_name = 'sections' then
      affected_cemetery_id := nullif(affected_row ->> 'cemetery_id', '')::uuid;
    elsif deceased_id is not null then
      select dr.plot_id into selected_plot_id
      from public.deceased_records dr
      where dr.id = deceased_id;
    end if;

    if selected_plot_id is not null then
      select p.row_id into selected_row_id from public.plots p where p.id = selected_plot_id;
    end if;
    if selected_row_id is not null then
      select r.section_id into selected_section_id from public.rows r where r.id = selected_row_id;
    end if;
    if selected_section_id is not null then
      select s.cemetery_id into affected_cemetery_id from public.sections s where s.id = selected_section_id;
    end if;
  end if;

  insert into public.audit_logs (cemetery_id, actor_user_id, action, entity_type, entity_id)
  values (affected_cemetery_id, auth.uid(), tg_op, tg_table_name, affected_id);

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'platform_admins', 'cemeteries', 'cemetery_memberships', 'sections', 'rows', 'plots',
    'deceased_records', 'deceased_private_details', 'memorial_photos',
    'memory_journey', 'qr_codes', 'memorial_messages'
  ] loop
    execute format(
      'create trigger audit_%I after insert or update or delete on public.%I for each row execute function public.capture_audit_log()',
      table_name,
      table_name
    );
  end loop;
end;
$$;
revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
revoke all on function public.capture_audit_log() from public, anon, authenticated;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'user_profiles', 'cemeteries', 'sections', 'rows', 'plots',
    'deceased_records', 'deceased_private_details', 'memorial_photos', 'memory_journey'
  ] loop
    execute format(
      'create trigger set_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      table_name,
      table_name
    );
  end loop;
end;
$$;
