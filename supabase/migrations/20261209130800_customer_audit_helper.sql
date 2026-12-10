-- [S2-DEV-02] Customer audit helper for the web app.
--
-- Rewritten 2026-12-09 for the live HOPE audit_log (table_name, action,
-- record_key, old_values, new_values, action_by). The first version wrote
-- the archived user_id / entity / entity_id / details columns.
--
-- Note: every insert and update on customer is already written to audit_log
-- by the customer_aiu_audit trigger. Call this helper only for events the
-- trigger cannot see, or the change will be logged twice.
--
-- audit_customer_event(actor, action, custno, details) writes one audit_log
-- row and returns its audit_id:
--   * action must be ADD, EDIT, DELETE or RESTORE (audit_log's own check);
--   * action_by is the actor's app_user email (or id), so the row shows the
--     person, not the service role;
--   * details goes into new_values.
-- Service role only.

CREATE OR REPLACE FUNCTION public.audit_customer_event(
    p_actor uuid,
    p_action text,
    p_custno text,
    p_details jsonb DEFAULT '{}'::jsonb
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_actor uuid := coalesce(p_actor, auth.uid());
    v_action text := upper(btrim(coalesce(p_action, '')));
    v_by text;
    v_audit_id bigint;
BEGIN
    IF v_actor IS NULL THEN
        RAISE EXCEPTION 'Authentication required'
            USING ERRCODE = '28000';
    END IF;

    IF v_action NOT IN ('ADD', 'EDIT', 'DELETE', 'RESTORE') THEN
        RAISE EXCEPTION 'Unknown audit action: %', p_action
            USING ERRCODE = '22023';
    END IF;

    SELECT coalesce(a.email, a.id::text) INTO v_by
    FROM public.app_user AS a
    WHERE a.id = v_actor;

    INSERT INTO public.audit_log (table_name, action, record_key, old_values, new_values, action_by)
    VALUES ('customer', v_action, p_custno, NULL,
            coalesce(p_details, '{}'::jsonb),
            left(coalesce(v_by, v_actor::text), 50))
    RETURNING audit_id INTO v_audit_id;

    RETURN v_audit_id;
END;
$$;

REVOKE ALL ON FUNCTION public.audit_customer_event(uuid, text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.audit_customer_event(uuid, text, text, jsonb) TO service_role;
