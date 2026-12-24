-- ==============================================================================
-- AT@NewsLo — Migration 007: Security Fixes (RLS Escalation, RPC & Upsert Guards)
-- Run inside Supabase SQL Editor (Project: nmnybpwgwkhdtoolmuxc)
-- Safe, idempotent — run AFTER 001..006.
-- ==============================================================================

-- 1. Harden is_editor_or_admin() with explicit search_path
create or replace function public.is_editor_or_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('sub_editor','senior_editor','chief_editor','admin')
  );
$$;

-- Helper: admin-only check for role / privilege changes
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- 2. Lock public.profiles UPDATE so users CANNOT self-promote role / kyc_status / strike_count
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update"
  on public.profiles
  for update
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

create or replace function public.guard_profile_privilege_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  -- Allow direct SQL Editor / migrations (no JWT) or server service_role JWT.
  -- Uses session_user (NOT current_user) because this trigger is SECURITY DEFINER.
  if v_jwt_role = 'service_role' or (v_jwt_role = '' and session_user in ('postgres', 'supabase_admin')) then
    return new;
  end if;

  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'Forbidden: only admins can modify profiles.role';
  end if;

  if (new.kyc_status is distinct from old.kyc_status or new.strike_count is distinct from old.strike_count)
     and not public.is_editor_or_admin() then
    raise exception 'Forbidden: only editors or admins can modify kyc_status or strike_count';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_profile_privileges on public.profiles;
create trigger trg_guard_profile_privileges
  before update on public.profiles
  for each row
  execute function public.guard_profile_privilege_columns();

-- 3. Restrict 005 atomic counter RPCs strictly to service_role (Next.js API rate limits apply)
do $$
begin
  if to_regprocedure('public.increment_article_reaction(uuid, text)') is not null then
    revoke execute on function public.increment_article_reaction(uuid, text) from public, anon, authenticated;
    grant execute on function public.increment_article_reaction(uuid, text) to service_role;
  end if;

  if to_regprocedure('public.vote_poll(uuid, text)') is not null then
    revoke execute on function public.vote_poll(uuid, text) from public, anon, authenticated;
    grant execute on function public.vote_poll(uuid, text) to service_role;
  end if;

  if to_regprocedure('public.increment_banner_metric(uuid, text)') is not null then
    revoke execute on function public.increment_banner_metric(uuid, text) from public, anon, authenticated;
    grant execute on function public.increment_banner_metric(uuid, text) to service_role;
  end if;
end;
$$;

-- 4. Force comment writes through rate-limited /api/comments (service_role)
drop policy if exists "pub insert comments" on public.article_comments;
revoke insert on table public.article_comments from anon, authenticated;

-- 5. Safe single-token push registration RPC (replaces broad direct UPDATE on push_tokens).
--    Direct anon/authenticated UPDATE with USING (true) would allow mass-disabling all devices;
--    this RPC only inserts/updates the single caller token and never exposes existing rows.
drop policy if exists "public_update_push_tokens" on public.push_tokens;
revoke update on public.push_tokens from anon, authenticated;

create or replace function public.register_push_token(
  p_token text,
  p_platform text,
  p_mandal_id text default 'all',
  p_alerts_enabled boolean default true
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_token is null or char_length(p_token) < 15 or p_token not like 'ExponentPushToken[%]' then
    raise exception 'Invalid Expo push token';
  end if;
  if p_platform not in ('ios', 'android', 'web') then
    raise exception 'Invalid platform';
  end if;
  if p_mandal_id is null or p_mandal_id !~ '^(all|[a-z0-9-]+)$' then
    raise exception 'Invalid mandal_id';
  end if;

  insert into public.push_tokens (expo_push_token, platform, mandal_id, alerts_enabled, updated_at)
  values (p_token, p_platform, p_mandal_id, coalesce(p_alerts_enabled, true), now())
  on conflict (expo_push_token) do update
    set platform = excluded.platform,
        mandal_id = excluded.mandal_id,
        alerts_enabled = excluded.alerts_enabled,
        updated_at = now();
end;
$$;

revoke execute on function public.register_push_token(text, text, text, boolean) from public;
grant execute on function public.register_push_token(text, text, text, boolean) to anon, authenticated, service_role;
