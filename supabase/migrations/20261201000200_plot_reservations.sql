-- Authenticated visitors may request an available plot. Cemetery admins review
-- the request; approving it reserves the plot in the same transaction.
create table public.plot_reservation_requests (
  id uuid primary key default gen_random_uuid(),
  plot_id uuid not null references public.plots(id) on delete restrict,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  requester_name text not null default 'EverRest member',
  requester_email text not null,
  note text check (note is null or char_length(note) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  check ((status = 'pending' and reviewed_at is null and reviewed_by is null)
    or (status <> 'pending' and reviewed_at is not null))
);

create unique index plot_reservation_one_pending_per_plot
  on public.plot_reservation_requests(plot_id) where status = 'pending';
create index plot_reservation_user_recent_idx
  on public.plot_reservation_requests(user_id, created_at desc);

alter table public.plot_reservation_requests enable row level security;

create policy plot_reservation_requests_read_owner_or_cemetery_admin
  on public.plot_reservation_requests for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1
      from public.plots p
      join public.rows r on r.id = p.row_id
      join public.sections s on s.id = r.section_id
      where p.id = plot_reservation_requests.plot_id
        and (select public.has_cemetery_admin(s.cemetery_id))
    )
  );

create policy plot_reservation_requests_create_own_pending
  on public.plot_reservation_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending');

grant select, insert on public.plot_reservation_requests to authenticated;

create or replace function public.prepare_plot_reservation_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_name text;
  v_status public.plot_status;
  v_archived_at timestamptz;
  v_row_active boolean;
  v_section_active boolean;
  v_cemetery_status public.cemetery_status;
begin
  if new.user_id is distinct from (select auth.uid()) then
    raise exception 'You may only request a plot for your own account.' using errcode = '42501';
  end if;
  if new.status <> 'pending' then
    raise exception 'A new plot request must be pending.' using errcode = '23514';
  end if;

  select u.email, coalesce(nullif(trim(up.display_name), ''), 'EverRest member')
    into v_email, v_name
  from auth.users u
  left join public.user_profiles up on up.user_id = u.id
  where u.id = new.user_id;
  if v_email is null then
    raise exception 'An email address is required to request a plot.' using errcode = '23514';
  end if;

  select p.status, p.archived_at, r.is_active, s.is_active, c.status
    into v_status, v_archived_at, v_row_active, v_section_active, v_cemetery_status
  from public.plots p
  join public.rows r on r.id = p.row_id
  join public.sections s on s.id = r.section_id
  join public.cemeteries c on c.id = s.cemetery_id
  where p.id = new.plot_id
  for update of p;

  if not found or v_status <> 'available'::public.plot_status
      or v_archived_at is not null or not v_row_active or not v_section_active
      or v_cemetery_status <> 'published'::public.cemetery_status then
    raise exception 'This plot is not available for reservation.' using errcode = '23514';
  end if;
  if exists (select 1 from public.deceased_records dr where dr.plot_id = new.plot_id) then
    raise exception 'This plot is already occupied.' using errcode = '23514';
  end if;

  new.requester_email := v_email;
  new.requester_name := v_name;
  new.note := nullif(trim(new.note), '');
  return new;
end;
$$;
revoke all on function public.prepare_plot_reservation_request() from public, anon, authenticated;
create trigger plot_reservation_requests_prepare
  before insert on public.plot_reservation_requests
  for each row execute function public.prepare_plot_reservation_request();

create or replace function public.review_plot_reservation(p_request_id uuid, p_decision text)
returns public.plot_reservation_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.plot_reservation_requests%rowtype;
  v_cemetery_id uuid;
  v_plot_status public.plot_status;
begin
  if p_decision is null or p_decision not in ('approve', 'reject') then
    raise exception 'Choose approve or reject.' using errcode = '22023';
  end if;

  select * into v_request
  from public.plot_reservation_requests
  where id = p_request_id
  for update;
  if not found then
    raise exception 'Plot reservation request not found.' using errcode = 'P0002';
  end if;

  select s.cemetery_id, p.status into v_cemetery_id, v_plot_status
  from public.plots p
  join public.rows r on r.id = p.row_id
  join public.sections s on s.id = r.section_id
  where p.id = v_request.plot_id
  for update of p;

  if not public.has_cemetery_admin(v_cemetery_id) then
    raise exception 'You are not allowed to review this cemetery’s requests.' using errcode = '42501';
  end if;
  if v_request.status <> 'pending' then
    raise exception 'This request has already been reviewed.' using errcode = '23514';
  end if;

  if p_decision = 'approve' then
    if v_plot_status <> 'available'::public.plot_status
      or exists (select 1 from public.deceased_records dr where dr.plot_id = v_request.plot_id) then
      raise exception 'The plot is no longer available. Reject this request and review the plot status.' using errcode = '23514';
    end if;
    update public.plots set status = 'reserved'::public.plot_status where id = v_request.plot_id;
  end if;

  update public.plot_reservation_requests
  set status = case when p_decision = 'approve' then 'approved' else 'rejected' end,
      reviewed_at = now(), reviewed_by = (select auth.uid())
  where id = p_request_id
  returning * into v_request;
  return v_request;
end;
$$;
revoke all on function public.review_plot_reservation(uuid, text) from public, anon, authenticated;
grant execute on function public.review_plot_reservation(uuid, text) to authenticated;
