-- EverRest Phase 7 verification. Run after 20261201000600_phase7_secure_qr_codes.sql.
DO $$
BEGIN
  IF to_regclass('public.qr_codes') IS NULL THEN
    RAISE EXCEPTION 'qr_codes table is missing';
  END IF;

  IF has_table_privilege('anon', 'public.qr_codes', 'SELECT') THEN
    RAISE EXCEPTION 'Anonymous users must not be able to read qr_codes';
  END IF;

  IF has_table_privilege('authenticated', 'public.qr_codes', 'SELECT') THEN
    RAISE EXCEPTION 'Authenticated browser users must not be able to read qr_codes directly';
  END IF;

  IF has_function_privilege('anon', 'public.rotate_memorial_qr_code(uuid,bytea,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Anonymous users must not execute QR rotation';
  END IF;

  IF has_function_privilege('authenticated', 'public.rotate_memorial_qr_code(uuid,bytea,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Authenticated browser users must not execute QR rotation';
  END IF;

  IF NOT has_function_privilege('service_role', 'public.rotate_memorial_qr_code(uuid,bytea,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role must be able to execute QR rotation';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename = 'qr_codes'
      AND indexname = 'qr_codes_one_active_per_memorial'
  ) THEN
    RAISE EXCEPTION 'Unique active QR index is missing';
  END IF;

  RAISE NOTICE 'Phase 7 database permission checks passed.';
END;
$$;
