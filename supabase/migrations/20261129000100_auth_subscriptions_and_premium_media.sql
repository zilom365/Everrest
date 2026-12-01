-- EverRest Phase 3: subscriptions and premium memorial media.
-- Auth users and administrator roles reuse the Phase 2 auth.users/profile setup.

create table public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(trim(name)) between 2 and 100),
  description text,
  price_amount numeric(10, 2) check (price_amount is null or price_amount >= 0),
  currency char(3),
  billing_interval text not null check (billing_interval in ('free', 'monthly', 'yearly')),
  features jsonb not null default '[]'::jsonb check (jsonb_typeof(features) = 'array'),
  is_premium boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((billing_interval = 'free' and not is_premium) or (billing_interval <> 'free' and is_premium)),
  check (currency is null or currency ~ '^[A-Z]{3}$')
);

create table public.user_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id uuid not null references public.subscription_plans (id) on delete restrict,
  status text not null default 'pending' check (status in ('pending', 'active', 'expired', 'cancelled')),
  starts_at timestamptz,
  expires_at timestamptz,
  billing_interval text not null check (billing_interval in ('monthly', 'yearly')),
  payment_reference text,
  activation_source text not null default 'manual_test'
    check (activation_source in ('manual_test', 'manual', 'payment_gateway')),
  activated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_at is null or starts_at is null or expires_at > starts_at),
  check (status <> 'active' or (starts_at is not null and expires_at is not null))
);

create table public.subscription_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id uuid not null references public.subscription_plans (id) on delete restrict,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'cancelled')),
  requester_note text check (requester_note is null or char_length(requester_note) <= 1000),
  admin_note text check (admin_note is null or char_length(admin_note) <= 1000),
  requested_at timestamptz not null default now(),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'pending' and reviewed_at is null) or status <> 'pending')
);

create unique index subscription_requests_one_pending_per_plan
  on public.subscription_requests (user_id, plan_id) where status = 'pending';
create index user_subscriptions_user_status_expiry_idx
  on public.user_subscriptions (user_id, status, expires_at desc);
create index subscription_requests_status_date_idx
  on public.subscription_requests (status, requested_at desc);

create table public.memorial_media (
  id uuid primary key default gen_random_uuid(),
  deceased_record_id uuid not null references public.deceased_records (id) on delete cascade,
  media_kind text not null check (media_kind in ('video', 'voice_note')),
  storage_path text not null unique check (storage_path !~ '(^/|\.\.|\\)'),
  title text not null check (char_length(trim(title)) between 1 and 180),
  description text check (description is null or char_length(description) <= 1000),
  approval_status public.photo_approval_status not null default 'pending',
  sort_order integer not null default 0,
  uploaded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index memorial_media_record_public_idx
  on public.memorial_media (deceased_record_id, approval_status, sort_order);

alter table public.subscription_plans enable row level security;
alter table public.user_subscriptions enable row level security;
alter table public.subscription_requests enable row level security;
alter table public.memorial_media enable row level security;

create policy subscription_plans_read_active
  on public.subscription_plans for select to anon, authenticated
  using (is_active);
create policy subscription_plans_admin_all
  on public.subscription_plans for all to authenticated
  using ((select public.is_platform_admin()))
  with check ((select public.is_platform_admin()));

create policy user_subscriptions_read_own_or_admin
  on public.user_subscriptions for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_platform_admin()));

create policy subscription_requests_read_own_or_admin
  on public.subscription_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_platform_admin()));
create policy subscription_requests_insert_own_pending
  on public.subscription_requests for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1 from public.subscription_plans sp
      where sp.id = plan_id and sp.is_active and sp.is_premium
    )
  );

create policy memorial_media_admin_all
  on public.memorial_media for all to authenticated
  using (exists (
    select 1
    from public.deceased_records dr
    join public.plots p on p.id = dr.plot_id
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    where dr.id = memorial_media.deceased_record_id
      and (select public.has_cemetery_admin(s.cemetery_id))
  ))
  with check (exists (
    select 1
    from public.deceased_records dr
    join public.plots p on p.id = dr.plot_id
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    where dr.id = memorial_media.deceased_record_id
      and (select public.has_cemetery_admin(s.cemetery_id))
  ));

-- Public visitors get media labels only. Storage paths remain private and are never exposed here.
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
where mm.approval_status = 'approved'
  and dr.status = 'published'
  and s.is_active
  and c.status = 'published';

create or replace function public.is_admin_for_premium_media_path(p_object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_deceased_id uuid;
  v_cemetery_id uuid;
begin
  if split_part(p_object_name, '/', 1) !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;

  v_deceased_id := split_part(p_object_name, '/', 1)::uuid;
  select s.cemetery_id into v_cemetery_id
  from public.deceased_records dr
  join public.plots p on p.id = dr.plot_id
  join public.rows r on r.id = p.row_id
  join public.sections s on s.id = r.section_id
  where dr.id = v_deceased_id;

  return v_cemetery_id is not null and public.has_cemetery_admin(v_cemetery_id);
end;
$$;
revoke all on function public.is_admin_for_premium_media_path(text) from public, anon, authenticated;
grant execute on function public.is_admin_for_premium_media_path(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'memorial-premium',
  'memorial-premium',
  false,
  104857600,
  array['video/mp4', 'video/webm', 'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/webm']::text[]
)
on conflict (id) do update
set name = excluded.name,
    public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy premium_media_admin_read
  on storage.objects for select to authenticated
  using (bucket_id = 'memorial-premium' and (select public.is_admin_for_premium_media_path(name)));
create policy premium_media_admin_insert
  on storage.objects for insert to authenticated
  with check (bucket_id = 'memorial-premium' and (select public.is_admin_for_premium_media_path(name)));
create policy premium_media_admin_update
  on storage.objects for update to authenticated
  using (bucket_id = 'memorial-premium' and (select public.is_admin_for_premium_media_path(name)))
  with check (bucket_id = 'memorial-premium' and (select public.is_admin_for_premium_media_path(name)));
create policy premium_media_admin_delete
  on storage.objects for delete to authenticated
  using (bucket_id = 'memorial-premium' and (select public.is_admin_for_premium_media_path(name)));

create trigger set_subscription_plans_updated_at before update on public.subscription_plans
  for each row execute function public.set_updated_at();
create trigger set_user_subscriptions_updated_at before update on public.user_subscriptions
  for each row execute function public.set_updated_at();
create trigger set_subscription_requests_updated_at before update on public.subscription_requests
  for each row execute function public.set_updated_at();
create trigger set_memorial_media_updated_at before update on public.memorial_media
  for each row execute function public.set_updated_at();

-- Mutations run only from the authenticated admin Edge Function with the service role.
-- These functions keep activation/cancellation changes atomic and record test activation explicitly.
create or replace function public.admin_activate_subscription(
  p_user_id uuid,
  p_plan_id uuid,
  p_admin_id uuid,
  p_request_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan public.subscription_plans%rowtype;
  v_start timestamptz := now();
  v_expiry timestamptz;
  v_subscription_id uuid;
begin
  if not exists (select 1 from public.platform_admins where user_id = p_admin_id) then
    raise exception 'Only a provisioned platform administrator may activate subscriptions';
  end if;

  select * into v_plan from public.subscription_plans
  where id = p_plan_id and is_active and is_premium;
  if not found then
    raise exception 'Select an active Premium plan';
  end if;

  if v_plan.billing_interval = 'monthly' then
    v_expiry := v_start + interval '1 month';
  elsif v_plan.billing_interval = 'yearly' then
    v_expiry := v_start + interval '1 year';
  else
    raise exception 'Only monthly and yearly Premium plans can be activated';
  end if;

  update public.user_subscriptions
  set status = case when expires_at <= v_start then 'expired' else 'cancelled' end
  where user_id = p_user_id and status = 'active';

  insert into public.user_subscriptions (
    user_id, plan_id, status, starts_at, expires_at, billing_interval,
    payment_reference, activation_source, activated_by
  ) values (
    p_user_id, p_plan_id, 'active', v_start, v_expiry, v_plan.billing_interval,
    null, 'manual_test', p_admin_id
  ) returning id into v_subscription_id;

  if p_request_id is not null then
    update public.subscription_requests
    set status = 'approved', reviewed_by = p_admin_id, reviewed_at = v_start
    where id = p_request_id and user_id = p_user_id and plan_id = p_plan_id and status = 'pending';
    if not found then
      raise exception 'The linked subscription request is no longer pending';
    end if;
  end if;

  return v_subscription_id;
end;
$$;

create or replace function public.admin_cancel_subscription(p_subscription_id uuid, p_admin_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.platform_admins where user_id = p_admin_id) then
    raise exception 'Only a provisioned platform administrator may cancel subscriptions';
  end if;

  update public.user_subscriptions
  set status = 'cancelled'
  where id = p_subscription_id and status in ('active', 'pending');
  if not found then
    raise exception 'Subscription was not found or is already closed';
  end if;
end;
$$;

create or replace function public.admin_decline_subscription_request(
  p_request_id uuid,
  p_admin_id uuid,
  p_admin_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.platform_admins where user_id = p_admin_id) then
    raise exception 'Only a provisioned platform administrator may review requests';
  end if;

  update public.subscription_requests
  set status = 'declined', reviewed_by = p_admin_id, reviewed_at = now(), admin_note = p_admin_note
  where id = p_request_id and status = 'pending';
  if not found then
    raise exception 'Subscription request was not found or already reviewed';
  end if;
end;
$$;

revoke all on function public.admin_activate_subscription(uuid, uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.admin_cancel_subscription(uuid, uuid) from public, anon, authenticated;
revoke all on function public.admin_decline_subscription_request(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.admin_activate_subscription(uuid, uuid, uuid, uuid) to service_role;
grant execute on function public.admin_cancel_subscription(uuid, uuid) to service_role;
grant execute on function public.admin_decline_subscription_request(uuid, uuid, text) to service_role;

revoke all on public.subscription_plans, public.user_subscriptions,
  public.subscription_requests, public.memorial_media from public, anon, authenticated;
grant select on public.subscription_plans to anon, authenticated;
grant insert, update, delete on public.subscription_plans to authenticated;
grant select on public.user_subscriptions to authenticated;
grant select, insert on public.subscription_requests to authenticated;
grant select, insert, update, delete on public.memorial_media to authenticated;
grant select on public.public_memorial_media to anon, authenticated;

insert into public.subscription_plans
  (slug, name, description, price_amount, currency, billing_interval, features, is_premium, sort_order)
values
  ('free', 'Free', 'Public memorial pages, approved photographs, and basic grave location.', 0, null, 'free',
    '["Public memorial information", "Approved photographs and galleries", "Cemetery, section, and plot details", "Basic grave location"]'::jsonb, false, 0),
  ('premium-monthly', 'Premium Monthly', 'Premium video and voice memories. Price can be configured later.', null, null, 'monthly',
    '["Everything in Free", "Memorial videos", "Voice notes and audio memories", "Premium multimedia memories"]'::jsonb, true, 1),
  ('premium-yearly', 'Premium Yearly', 'Premium video and voice memories. Price can be configured later.', null, null, 'yearly',
    '["Everything in Free", "Memorial videos", "Voice notes and audio memories", "Premium multimedia memories"]'::jsonb, true, 2)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  billing_interval = excluded.billing_interval,
  features = excluded.features,
  is_premium = excluded.is_premium,
  is_active = true,
  sort_order = excluded.sort_order;

comment on table public.user_subscriptions is
  'History of subscriptions. Premium access also requires active status, a start time in the past, and an expiry time in the future.';
comment on table public.subscription_requests is
  'Manual requests only; a request is not a payment or an active subscription.';
comment on view public.public_memorial_media is
  'Approved published premium media labels only; never includes private storage paths.';
