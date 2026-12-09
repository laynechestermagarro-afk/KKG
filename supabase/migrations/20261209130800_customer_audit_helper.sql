-- [S2-DEV-02] Audit helper for Customer mutations aligned with audit_user().
--
-- Extends the Sprint 1 audit_user() / audit_log contract so authenticated
-- PostgreSQL sessions and server-side API routes record customer create and
-- edit events consistently in public.audit_log.

CREATE OR REPLACE FUNCTION public.audit_customer_event(
    p_actor uuid,
    p_action text,
    p_cust_no text,
    p_details jsonb DEFAULT '{}'::jsonb
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_actor uuid := COALESCE(p_actor, auth.uid());
    v_log_id bigint;
BEGIN
    IF v_actor IS NULL THEN
        RAISE EXCEPTION 'Authentication required'
            USING ERRCODE = '28000';
    END IF;

    INSERT INTO public.audit_log (user_id, action, entity, entity_id, details)
    VALUES (v_actor, p_action, 'customer', p_cust_no, COALESCE(p_details, '{}'::jsonb))
    RETURNING id INTO v_log_id;

    RETURN v_log_id;
END;
$$;

REVOKE ALL ON FUNCTION public.audit_customer_event(uuid, text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.audit_customer_event(uuid, text, text, jsonb) TO service_role;
