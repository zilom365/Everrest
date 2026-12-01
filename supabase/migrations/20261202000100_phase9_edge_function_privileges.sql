-- EverRest Phase 9: make the minimum server-side read privileges explicit.
--
-- Phase 7 QR management and Phase 8 Premium playback use Supabase Edge Functions
-- with the service_role key. The browser must never receive these privileges.
-- This migration also makes the earlier one-off QR permission repair repeatable
-- when the project is recreated or moved to another Supabase environment.

GRANT USAGE ON SCHEMA public TO service_role;

-- QR code admin checks and registry lookups.
GRANT SELECT (user_id) ON public.platform_admins TO service_role;
GRANT SELECT (deceased_record_id, public_slug)
  ON public.public_memorials TO service_role;
GRANT SELECT (id, public_name, public_slug, status, archived_at, plot_id)
  ON public.deceased_records TO service_role;
GRANT SELECT (id, plot_number, row_id, archived_at)
  ON public.plots TO service_role;
GRANT SELECT (id, label, section_id, is_active)
  ON public.rows TO service_role;
GRANT SELECT (id, name, cemetery_id, is_active)
  ON public.sections TO service_role;
GRANT SELECT (id, name, status)
  ON public.cemeteries TO service_role;

-- Premium media entitlement, publication, and storage-path checks.
GRANT SELECT (user_id, plan_id, status, starts_at, expires_at)
  ON public.user_subscriptions TO service_role;
GRANT SELECT (id, is_premium, is_active)
  ON public.subscription_plans TO service_role;
GRANT SELECT (id, deceased_record_id, media_kind, storage_path, approval_status)
  ON public.memorial_media TO service_role;
GRANT SELECT (id, status, archived_at, plot_id)
  ON public.deceased_records TO service_role;
GRANT SELECT (id, row_id, archived_at)
  ON public.plots TO service_role;
GRANT SELECT (id, section_id, is_active)
  ON public.rows TO service_role;
GRANT SELECT (id, cemetery_id, is_active)
  ON public.sections TO service_role;
GRANT SELECT (id, status)
  ON public.cemeteries TO service_role;

COMMENT ON FUNCTION public.rotate_memorial_qr_code(uuid, bytea, uuid) IS
  'Service-role-only QR rotation. Phase 9 grants the Edge Function its explicit read access to public memorial publication data.';
COMMENT ON FUNCTION public.revoke_memorial_qr_code(uuid, uuid) IS
  'Service-role-only QR revocation. Phase 9 keeps browser roles unable to access QR token hashes.';
