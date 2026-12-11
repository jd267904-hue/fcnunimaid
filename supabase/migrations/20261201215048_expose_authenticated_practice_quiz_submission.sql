-- Expose quiz submission through the public API without an exposed SECURITY DEFINER wrapper.
-- The underlying scorer is SECURITY DEFINER in the non-exposed private schema and checks auth.uid().
CREATE OR REPLACE FUNCTION public.submit_practice_quiz(p_quiz_id uuid, p_responses jsonb)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT private.submit_practice_quiz(p_quiz_id, p_responses);
$$;

REVOKE ALL ON FUNCTION public.submit_practice_quiz(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_practice_quiz(uuid, jsonb) TO authenticated;
REVOKE USAGE ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;
REVOKE ALL ON FUNCTION private.submit_practice_quiz(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.submit_practice_quiz(uuid, jsonb) TO authenticated;
