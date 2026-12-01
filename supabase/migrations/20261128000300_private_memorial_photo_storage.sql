-- Keep the bucket private. Public access is granted per approved object through storage.objects RLS.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'memorial-photos',
  'memorial-photos',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']::text[]
)
on conflict (id) do update
set name = excluded.name,
    public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.is_public_memorial_photo(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memorial_photos mp
    join public.deceased_records dr on dr.id = mp.deceased_record_id
    join public.plots p on p.id = dr.plot_id
    join public.rows r on r.id = p.row_id
    join public.sections s on s.id = r.section_id
    join public.cemeteries c on c.id = s.cemetery_id
    where mp.storage_path = p_object_name
      and mp.approval_status = 'approved'
      and dr.status = 'published'
      and s.is_active
      and c.status = 'published'
  );
$$;

create or replace function public.is_admin_for_memorial_photo_path(p_object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  deceased_id uuid;
  cemetery_id uuid;
begin
  if split_part(p_object_name, '/', 1) !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;

  deceased_id := split_part(p_object_name, '/', 1)::uuid;

  select s.cemetery_id into cemetery_id
  from public.deceased_records dr
  join public.plots p on p.id = dr.plot_id
  join public.rows r on r.id = p.row_id
  join public.sections s on s.id = r.section_id
  where dr.id = deceased_id;

  return cemetery_id is not null and public.has_cemetery_admin(cemetery_id);
end;
$$;

revoke all on function public.is_public_memorial_photo(text) from public, anon, authenticated;
revoke all on function public.is_admin_for_memorial_photo_path(text) from public, anon, authenticated;
grant execute on function public.is_public_memorial_photo(text) to anon, authenticated;
grant execute on function public.is_admin_for_memorial_photo_path(text) to anon, authenticated;

create policy memorial_photos_public_or_admin_read
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'memorial-photos'
    and (
      public.is_public_memorial_photo(name)
      or (select public.is_admin_for_memorial_photo_path(name))
    )
  );

create policy memorial_photos_admin_upload
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'memorial-photos'
    and (select public.is_admin_for_memorial_photo_path(name))
  );

create policy memorial_photos_admin_update
  on storage.objects for update to authenticated
  using (
    bucket_id = 'memorial-photos'
    and (select public.is_admin_for_memorial_photo_path(name))
  )
  with check (
    bucket_id = 'memorial-photos'
    and (select public.is_admin_for_memorial_photo_path(name))
  );

create policy memorial_photos_admin_delete
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'memorial-photos'
    and (select public.is_admin_for_memorial_photo_path(name))
  );

comment on function public.is_public_memorial_photo(text) is
  'Returns true only for a photo approved for a published memorial in a published cemetery.';
