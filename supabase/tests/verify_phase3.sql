-- Run after 20261129000100_auth_subscriptions_and_premium_media.sql.
-- This is a read-only structural/security check; it does not create test accounts.
do $$
declare
  v_bucket_public boolean;
  v_plan_count integer;
begin
  if to_regclass('public.subscription_plans') is null
    or to_regclass('public.user_subscriptions') is null
    or to_regclass('public.subscription_requests') is null
    or to_regclass('public.memorial_media') is null
    or to_regclass('public.public_memorial_media') is null then
    raise exception 'One or more Phase 3 relations are missing';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.subscription_plans'::regclass)
    or not (select relrowsecurity from pg_class where oid = 'public.user_subscriptions'::regclass)
    or not (select relrowsecurity from pg_class where oid = 'public.subscription_requests'::regclass)
    or not (select relrowsecurity from pg_class where oid = 'public.memorial_media'::regclass) then
    raise exception 'RLS must be enabled on every Phase 3 table';
  end if;

  if has_table_privilege('anon', 'public.user_subscriptions', 'SELECT')
    or has_table_privilege('anon', 'public.subscription_requests', 'SELECT')
    or has_table_privilege('anon', 'public.memorial_media', 'SELECT') then
    raise exception 'Anonymous role can read a private Phase 3 table';
  end if;

  if not has_table_privilege('anon', 'public.subscription_plans', 'SELECT')
    or not has_table_privilege('anon', 'public.public_memorial_media', 'SELECT') then
    raise exception 'Public plan or safe memorial-media metadata access is missing';
  end if;

  if has_table_privilege('authenticated', 'public.user_subscriptions', 'INSERT')
    or has_table_privilege('authenticated', 'public.user_subscriptions', 'UPDATE')
    or has_table_privilege('authenticated', 'public.user_subscriptions', 'DELETE') then
    raise exception 'Authenticated clients must not directly alter subscription status';
  end if;

  if has_table_privilege('authenticated', 'public.platform_admins', 'INSERT')
    or has_table_privilege('authenticated', 'public.platform_admins', 'UPDATE')
    or has_table_privilege('authenticated', 'public.platform_admins', 'DELETE') then
    raise exception 'A browser user must not be able to grant or remove administrator status';
  end if;

  if has_function_privilege('anon', 'public.admin_activate_subscription(uuid,uuid,uuid,uuid)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.admin_activate_subscription(uuid,uuid,uuid,uuid)', 'EXECUTE') then
    raise exception 'Subscription activation RPC must not be callable from a browser role';
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'public_memorial_media'
      and column_name in ('storage_path', 'token_hash')
  ) then
    raise exception 'The public premium-media view exposes a private path or token';
  end if;

  select public into v_bucket_public from storage.buckets where id = 'memorial-premium';
  if coalesce(v_bucket_public, true) then
    raise exception 'The memorial-premium storage bucket must be private';
  end if;

  if exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname like 'premium_media_%'
      and (roles @> array['anon']::name[] or roles @> array['public']::name[])
  ) then
    raise exception 'Anonymous visitors must not have premium-storage access policies';
  end if;

  select count(*) into v_plan_count from public.subscription_plans;
  if v_plan_count < 3 then
    raise exception 'Free, monthly, and yearly development plans are missing';
  end if;
end;
$$;

select 'Phase 3 RLS, private media, plans, and server-only activation checks passed.' as verification_result;
