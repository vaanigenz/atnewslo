-- ==============================================================================
-- AT@NewsLo — Explicit Least-Privilege Grants & short_code Migration
-- Project: nmnybpwgwkhdtoolmuxc
-- Needed because "Grant API access to new tables automatically" is kept OFF (safer!).
-- RLS remains ON and enforces row-level access on every table.
-- ==============================================================================

-- 1. Ensure short_code exists for Fact-Check Verifier (atn.co/<id>)
alter table if exists public.articles add column if not exists short_code text unique;

-- 2. Schema usage
grant usage on schema public to anon, authenticated;

-- 3. Public read-only content (filtered further by RLS policies!)
grant select on table
  public.languages,
  public.states,
  public.districts,
  public.divisions,
  public.mandals,
  public.constituencies,
  public.articles,
  public.banners,
  public.live_streams,
  public.events,
  public.ticker_items,
  public.utility_cache,
  public.polls,
  public.jobs,
  public.classifieds
to anon, authenticated;

-- 4. Public submit-only tables (Flag/Report + IT Rules Grievance Desk)
grant insert on table
  public.content_reports,
  public.grievances
to anon, authenticated;

-- 5. Authenticated users (RLS policies restrict to own profile/drafts or editors!)
grant select, update on table public.profiles to authenticated;
grant insert, update on table public.articles to authenticated;
grant select on table public.reporter_payouts to authenticated;
grant select, insert, update, delete on table
  public.editorial_audit_logs,
  public.banners,
  public.live_streams,
  public.events,
  public.ticker_items,
  public.polls,
  public.jobs,
  public.classifieds,
  public.reporter_payouts,
  public.push_logs
to authenticated;
grant select on table
  public.content_reports,
  public.grievances
to authenticated;
