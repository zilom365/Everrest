-- EverRest Phase 8 verification. Read-only checks against the migrated schema.
do $$
declare
  v_bucket_public boolean;
  v_rls_enabled boolean;
begin
  if to_regclass('public.memorial_media') is null then
    raise exception 'public.memorial_media is missing';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'memorial_media' and column_name = 'content_type'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'memorial_media' and column_name = 'file_size_bytes'
  ) then
    raise exception 'Phase 8 media metadata columns are missing. Apply 20261201000700_phase8_memorial_media_management.sql.';
  end if;

  select relrowsecurity into v_rls_enabled
  from pg_class where oid = 'public.memorial_media'::regclass;
  if not coalesce(v_rls_enabled, false) then
    raise exception 'RLS must remain enabled on memorial_media';
  end if;

  if has_table_privilege('anon', 'public.memorial_media', 'SELECT') then
    raise exception 'Anonymous users must not select private memorial_media rows directly';
  end if;

  if not has_table_privilege('anon', 'public.public_memorial_media', 'SELECT') then
    raise exception 'Anonymous users should be able to read the public-safe media view';
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'public_memorial_media'
      and column_name in ('storage_path', 'content_type', 'file_size_bytes')
  ) then
    raise exception 'The public media view must not expose storage paths or upload metadata';
  end if;

  select public into v_bucket_public from storage.buckets where id = 'memorial-premium';
  if v_bucket_public is null then
    raise exception 'The memorial-premium bucket is missing';
  end if;
  if v_bucket_public then
    raise exception 'The memorial-premium bucket must remain private';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'premium_media_admin_insert'
  ) then
    raise exception 'Administrator-only premium media upload policy is missing';
  end if;

  raise notice 'Phase 8 schema/security checks passed.';
end $$;
