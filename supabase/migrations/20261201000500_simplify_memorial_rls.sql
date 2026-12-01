-- Avoid recursively expanding cemetery RLS joins when reading a memorial.
-- The security-definer helpers below perform the checks once as the database
-- owner; callers only receive a boolean and still get row-level filtering.

create or replace function public.is_public_memorial_record(
  p_deceased_record_id uuid,
  p_resource text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_resource not in ('record', 'photos', 'memory_journey', 'messages', 'media') then false
  else exists (
    select 1
    from public.deceased_records dr
    join public.plots p on p.id = dr.plot_id
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    join public.cemeteries c on c.id = s.cemetery_id
    where dr.id = p_deceased_record_id
      and dr.status = 'published' and dr.archived_at is null
      and p.archived_at is null and r.is_active and s.is_active
      and c.status = 'published'
      and case p_resource
        when 'photos' then dr.show_photos
        when 'memory_journey' then dr.show_memory_journey
        else true
      end
  ) end;
$$;

revoke all on function public.is_public_memorial_record(uuid, text) from public;
grant execute on function public.is_public_memorial_record(uuid, text) to anon, authenticated;

create index if not exists memorial_photos_record_profile_sort_idx
  on public.memorial_photos (deceased_record_id, is_profile desc, sort_order, created_at desc);
create index if not exists memory_journey_record_sort_idx
  on public.memory_journey (deceased_record_id, sort_order, created_at);
create index if not exists memorial_contributions_record_created_idx
  on public.memorial_contributions (deceased_record_id, created_at desc);
create index if not exists memorial_family_permissions_record_created_idx
  on public.memorial_family_permissions (deceased_record_id, created_at);

drop policy deceased_records_read_published on public.deceased_records;
create policy deceased_records_read_published
  on public.deceased_records for select to anon, authenticated
  using (public.is_public_memorial_record(id, 'record'));

drop policy deceased_records_admin_all on public.deceased_records;
create policy deceased_records_admin_all
  on public.deceased_records for all to authenticated
  using (public.can_manage_memorial(id))
  with check (public.can_manage_memorial(id));

drop policy deceased_private_details_admin_all on public.deceased_private_details;
create policy deceased_private_details_admin_all
  on public.deceased_private_details for all to authenticated
  using (public.can_manage_memorial(deceased_record_id))
  with check (public.can_manage_memorial(deceased_record_id));

drop policy memorial_photos_read_approved on public.memorial_photos;
create policy memorial_photos_read_approved
  on public.memorial_photos for select to anon, authenticated
  using (
    approval_status = 'approved'
    and public.is_public_memorial_record(deceased_record_id, 'photos')
  );

drop policy memorial_photos_admin_all on public.memorial_photos;
create policy memorial_photos_admin_all
  on public.memorial_photos for all to authenticated
  using (public.can_manage_memorial(deceased_record_id))
  with check (public.can_manage_memorial(deceased_record_id));

drop policy memory_journey_read_public on public.memory_journey;
create policy memory_journey_read_public
  on public.memory_journey for select to anon, authenticated
  using (
    is_public
    and public.is_public_memorial_record(deceased_record_id, 'memory_journey')
  );

drop policy memory_journey_admin_all on public.memory_journey;
create policy memory_journey_admin_all
  on public.memory_journey for all to authenticated
  using (public.can_manage_memorial(deceased_record_id))
  with check (public.can_manage_memorial(deceased_record_id));

drop policy memorial_messages_read_approved on public.memorial_messages;
create policy memorial_messages_read_approved
  on public.memorial_messages for select to anon, authenticated
  using (
    moderation_status = 'approved'
    and public.is_public_memorial_record(deceased_record_id, 'messages')
  );

drop policy memorial_messages_admin_all on public.memorial_messages;
create policy memorial_messages_admin_all
  on public.memorial_messages for all to authenticated
  using (public.can_manage_memorial(deceased_record_id))
  with check (public.can_manage_memorial(deceased_record_id));

-- Refresh planner estimates after the new policies and supporting indexes.
analyze public.deceased_records;
analyze public.plots;
analyze public.rows;
analyze public.sections;
analyze public.cemeteries;
analyze public.memorial_photos;
analyze public.memory_journey;
analyze public.memorial_messages;

select 'Memorial RLS policies now use non-recursive access helpers.' as migration_result;
