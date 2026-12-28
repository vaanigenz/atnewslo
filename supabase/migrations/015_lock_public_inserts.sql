-- ==============================================================================
-- AT@NewsLo — Migration 015: Lock direct anonymous INSERT policies (rate-limit enforcement)
-- Safe, idempotent — run AFTER 001..014 in Supabase SQL Editor.
-- Forces writes through rate-limited server API routes (/api/reports, /api/support)
-- and the validated register_push_token() RPC so anon keys cannot bypass abuse limits.
-- ==============================================================================

begin;

drop policy if exists "pub insert content reports" on public.content_reports;
revoke insert on table public.content_reports from anon, authenticated;

drop policy if exists "pub insert grievances" on public.grievances;
revoke insert on table public.grievances from anon, authenticated;

drop policy if exists "public_upsert_push_tokens" on public.push_tokens;
revoke insert on table public.push_tokens from anon, authenticated;

commit;
