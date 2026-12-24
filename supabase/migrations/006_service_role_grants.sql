-- ==============================================================================
-- AT@NewsLo — Migration 006: Explicit service_role Grants
-- Project: nmnybpwgwkhdtoolmuxc
-- Fixes: "permission denied for table articles" when Supabase Auto-grant is OFF.
-- Safe, idempotent, keeps RLS enabled and anon/authenticated least-privilege intact!
-- ==============================================================================

grant usage on schema public to service_role;

grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant all privileges on all functions in schema public to service_role;

-- Ensure future tables/sequences/functions created by postgres also grant service_role
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant all on functions to service_role;
