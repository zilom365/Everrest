-- Phase 6 read-only migration/security verification.
-- Run after 20261201000300_phase6_memorial_experience.sql in the SQL Editor.
do $$
declare
  view_definition text;
begin
  if to_regclass('public.memorial_family_permissions') is null
     or to_regclass('public.memorial_contributions') is null then
    raise exception 'Phase 6 family access/contribution tables are missing.';
  end if;

  if not exists (
    select 1 from pg_attribute
    where attrelid = 'public.deceased_records'::regclass
      and attname = 'archived_at' and not attisdropped
  ) or not exists (
    select 1 from pg_attribute
    where attrelid = 'public.deceased_records'::regclass
      and attname = 'show_birth_date' and not attisdropped
  ) or not exists (
    select 1 from pg_attribute
    where attrelid = 'public.memorial_photos'::regclass
      and attname = 'is_profile' and not attisdropped
  ) or not exists (
    select 1 from pg_attribute
    where attrelid = 'public.memory_journey'::regclass
      and attname = 'photo_path' and not attisdropped
  ) then
    raise exception 'Expected Phase 6 memorial privacy or photo columns are missing.';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.memorial_family_permissions'::regclass)
     or not (select relrowsecurity from pg_class where oid = 'public.memorial_contributions'::regclass) then
    raise exception 'Family permission and contribution tables must have RLS enabled.';
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'memorial_contributions' and policyname = 'memorial_contributions_insert_authorized_family')
     or not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'memorial_contributions' and policyname = 'memorial_contributions_admin_all')
     or not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'memorial_photos_authorized_family_upload') then
    raise exception 'Family submission, administrator moderation, or storage policies are missing.';
  end if;

  if has_table_privilege('anon', 'public.deceased_private_details', 'select') then
    raise exception 'Anonymous visitors must not be able to read private deceased-person details.';
  end if;

  if has_table_privilege('anon', 'public.memorial_contributions', 'select')
     or has_table_privilege('anon', 'public.memorial_family_permissions', 'select') then
    raise exception 'Anonymous visitors must not read family permissions or pending contributions.';
  end if;

  if coalesce((select public from storage.buckets where id = 'memorial-photos'), true) then
    raise exception 'The memorial-photos bucket must remain private.';
  end if;

  select lower(pg_get_viewdef('public.public_memorials'::regclass, true)) into view_definition;
  if view_definition not like '%dr.status = ''published''%'
     or view_definition not like '%dr.archived_at is null%'
     or view_definition not like '%dr.show_birth_date%' then
    raise exception 'Public memorial view is missing publication, archive, or per-field privacy filters.';
  end if;

  if not has_function_privilege('authenticated', 'public.review_memorial_contribution(uuid,text)', 'execute')
     or has_function_privilege('anon', 'public.review_memorial_contribution(uuid,text)', 'execute') then
    raise exception 'Contribution review must be callable by authenticated users and unavailable to anonymous users.';
  end if;

  if to_regprocedure('public.is_public_memorial_record(uuid,text)') is not null then
    if not has_function_privilege('anon', 'public.is_public_memorial_record(uuid,text)', 'execute')
       or not exists (
         select 1 from pg_policies
         where schemaname = 'public' and tablename = 'memorial_photos'
           and policyname = 'memorial_photos_read_approved'
           and qual like '%is_public_memorial_record%'
       )
       or not exists (
         select 1 from pg_policies
         where schemaname = 'public' and tablename = 'memory_journey'
           and policyname = 'memory_journey_read_public'
           and qual like '%is_public_memorial_record%'
       ) then
      raise exception 'Optimized memorial public-read helper and policies are missing.';
    end if;
  end if;
end;
$$;

select 'Phase 6 schema, RLS, privacy views, and private photo storage checks passed.' as verification_result;
