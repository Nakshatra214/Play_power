-- Migration 0006: Fix Role Escalation Trigger for Server-Authorized Onboarding
-- Allows service_role and direct db administrators to update role and superhost status,
-- while continuing to strictly block regular client-side self-escalation via RLS.

CREATE OR REPLACE FUNCTION public.prevent_role_self_escalation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (new.role IS DISTINCT FROM old.role
      OR new.is_superhost IS DISTINCT FROM old.is_superhost)
     AND NOT (
       coalesce(auth.role(), '') = 'service_role' 
       OR public.is_admin() 
       OR current_user IN ('postgres', 'supabase_admin')
     ) THEN
    RAISE EXCEPTION 'Only admins can change role or superhost status';
  END IF;
  RETURN new;
END;
$$;
