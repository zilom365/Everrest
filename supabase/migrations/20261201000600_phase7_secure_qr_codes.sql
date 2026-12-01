-- EverRest Phase 7: secure QR token lifecycle.
-- QR secrets are written/read only by the qr-codes Edge Function using service_role.
-- The browser must never be able to select token_hash or mutate QR rows directly.

DROP POLICY IF EXISTS qr_codes_admin_all ON public.qr_codes;
REVOKE ALL ON TABLE public.qr_codes FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.qr_codes TO service_role;

CREATE OR REPLACE FUNCTION public.rotate_memorial_qr_code(
  p_deceased_record_id uuid,
  p_token_hash bytea,
  p_created_by uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_qr_id uuid;
BEGIN
  IF p_token_hash IS NULL OR octet_length(p_token_hash) <> 32 THEN
    RAISE EXCEPTION 'A SHA-256 token hash is required.' USING ERRCODE = '22023';
  END IF;

  IF p_created_by IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.platform_admins pa WHERE pa.user_id = p_created_by
  ) THEN
    RAISE EXCEPTION 'Platform administrator access is required.' USING ERRCODE = '42501';
  END IF;

  -- Only create public QR destinations for memorials that are currently publicly visible.
  IF NOT EXISTS (
    SELECT 1
    FROM public.public_memorials pm
    WHERE pm.deceased_record_id = p_deceased_record_id
  ) THEN
    RAISE EXCEPTION 'Publish the memorial and its cemetery before generating a public QR code.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.qr_codes
  SET is_active = false, revoked_at = now()
  WHERE deceased_record_id = p_deceased_record_id AND is_active = true;

  INSERT INTO public.qr_codes (deceased_record_id, token_hash, is_active, created_by)
  VALUES (p_deceased_record_id, p_token_hash, true, p_created_by)
  RETURNING id INTO v_qr_id;

  RETURN v_qr_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_memorial_qr_code(
  p_qr_code_id uuid,
  p_revoked_by uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated integer;
BEGIN
  IF p_revoked_by IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.platform_admins pa WHERE pa.user_id = p_revoked_by
  ) THEN
    RAISE EXCEPTION 'Platform administrator access is required.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.qr_codes
  SET is_active = false, revoked_at = now()
  WHERE id = p_qr_code_id AND is_active = true;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated = 1;
END;
$$;

REVOKE ALL ON FUNCTION public.rotate_memorial_qr_code(uuid, bytea, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.revoke_memorial_qr_code(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rotate_memorial_qr_code(uuid, bytea, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.revoke_memorial_qr_code(uuid, uuid) TO service_role;

COMMENT ON TABLE public.qr_codes IS
  'Private QR token registry. Only the qr-codes Edge Function may read or modify it; raw tokens are never stored.';
COMMENT ON FUNCTION public.rotate_memorial_qr_code(uuid, bytea, uuid) IS
  'Atomically revokes the prior active QR token and creates a new hash for a published memorial. Service-role only.';
COMMENT ON FUNCTION public.revoke_memorial_qr_code(uuid, uuid) IS
  'Revokes an active QR token. Service-role only.';
