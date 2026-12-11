-- Prevent the internal RLS DDL event-trigger helper from being invoked as a public RPC.
-- The event trigger itself continues to run under its owner for table-creation events.
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
