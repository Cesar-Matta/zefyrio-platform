-- Migration 0004 — Internal functions are no longer callable through the API.
-- handle_new_user runs only from the auth.users trigger and rls_auto_enable only
-- from the ensure_rls event trigger; neither needs EXECUTE for anon or signed-in
-- users. Applied to production on 2026-12-14. Safe to run more than once.

ALTER FUNCTION public.handle_new_user() SET search_path = '';
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
