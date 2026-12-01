-- EverRest Phase 9: read-only integration and privilege checks.
DO $$
DECLARE
  v_qr_rls boolean;
  v_media_rls boolean;
  v_bucket_public boolean;
BEGIN
  IF to_regclass('public.qr_codes') IS NULL THEN
    RAISE EXCEPTION 'QR registry is missing';
  END IF;
  SELECT relrowsecurity INTO v_qr_rls FROM pg_class WHERE oid = 'public.qr_codes'::regclass;
  IF NOT coalesce(v_qr_rls, false) THEN
    RAISE EXCEPTION 'RLS must remain enabled on qr_codes';
  END IF;
  IF has_table_privilege('anon', 'public.qr_codes', 'SELECT') OR
     has_table_privilege('anon', 'public.qr_codes', 'INSERT') OR
     has_table_privilege('anon', 'public.qr_codes', 'UPDATE') OR
     has_table_privilege('anon', 'public.qr_codes', 'DELETE') OR
     has_table_privilege('authenticated', 'public.qr_codes', 'SELECT') OR
     has_table_privilege('authenticated', 'public.qr_codes', 'INSERT') OR
     has_table_privilege('authenticated', 'public.qr_codes', 'UPDATE') OR
     has_table_privilege('authenticated', 'public.qr_codes', 'DELETE') THEN
    RAISE EXCEPTION 'Browser roles must not read or mutate QR token hashes';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.rotate_memorial_qr_code(uuid,bytea,uuid)', 'EXECUTE') OR
     NOT has_function_privilege('service_role', 'public.revoke_memorial_qr_code(uuid,uuid)', 'EXECUTE') OR
     has_function_privilege('anon', 'public.rotate_memorial_qr_code(uuid,bytea,uuid)', 'EXECUTE') OR
     has_function_privilege('authenticated', 'public.revoke_memorial_qr_code(uuid,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'QR rotation/revocation functions must remain service-role-only';
  END IF;

  IF NOT has_column_privilege('service_role', 'public.public_memorials', 'deceased_record_id', 'SELECT') OR
     NOT has_column_privilege('service_role', 'public.public_memorials', 'public_slug', 'SELECT') THEN
    RAISE EXCEPTION 'QR resolver service-role view grants are missing; apply the Phase 9 privilege migration';
  END IF;
  IF NOT has_column_privilege('service_role', 'public.user_subscriptions', 'expires_at', 'SELECT') OR
     NOT has_column_privilege('service_role', 'public.memorial_media', 'storage_path', 'SELECT') THEN
    RAISE EXCEPTION 'Premium media Edge Function read grants are missing';
  END IF;

  SELECT relrowsecurity INTO v_media_rls FROM pg_class WHERE oid = 'public.memorial_media'::regclass;
  IF NOT coalesce(v_media_rls, false) THEN
    RAISE EXCEPTION 'RLS must remain enabled on memorial_media';
  END IF;
  IF has_table_privilege('anon', 'public.memorial_media', 'SELECT') THEN
    RAISE EXCEPTION 'Anonymous users must not read private memorial_media metadata';
  END IF;
  IF NOT has_table_privilege('anon', 'public.public_memorial_media', 'SELECT') THEN
    RAISE EXCEPTION 'Public-safe memorial media view is not readable by visitors';
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'public_memorial_media'
      AND column_name IN ('storage_path', 'content_type', 'file_size_bytes')
  ) THEN
    RAISE EXCEPTION 'Public media view exposes private storage or upload metadata';
  END IF;

  SELECT public INTO v_bucket_public FROM storage.buckets WHERE id = 'memorial-premium';
  IF v_bucket_public IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'The memorial-premium bucket must exist and remain private';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'premium_media_admin_read') OR
     NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'premium_media_admin_insert') OR
     NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'premium_media_admin_update') OR
     NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'premium_media_admin_delete') THEN
    RAISE EXCEPTION 'Administrator-only Premium media Storage policies are incomplete';
  END IF;

  RAISE NOTICE 'Phase 9 database privilege and privacy checks passed.';
END $$;
