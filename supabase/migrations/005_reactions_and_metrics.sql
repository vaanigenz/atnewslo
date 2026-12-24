-- ==============================================================================
-- AT@NewsLo — Migration 005: Reactions, Poll Voting, Banner Metrics & Mandi Prices
-- Run inside Supabase SQL Editor (Project: nmnybpwgwkhdtoolmuxc)
-- Safe, idempotent, RLS enabled, explicit GRANTs!
-- ==============================================================================

-- 1. Add dislikes_count column to articles if missing
alter table public.articles
  add column if not exists dislikes_count integer not null default 0;

-- 2. Optional DB-backed mandi prices table (UI falls back to static sample when empty)
create table if not exists public.mandi_prices (
  id uuid primary key default gen_random_uuid(),
  district_id text not null default 'markapur' references public.districts(id),
  crop_en text not null,
  crop_te text not null,
  price_label text not null,
  change_label text not null default '0',
  updated_at timestamptz not null default now()
);

alter table public.mandi_prices enable row level security;

drop policy if exists "pub read mandi prices" on public.mandi_prices;
create policy "pub read mandi prices"
  on public.mandi_prices for select using (true);

drop policy if exists "editors manage mandi prices" on public.mandi_prices;
create policy "editors manage mandi prices"
  on public.mandi_prices for all using (public.is_editor_or_admin());

grant select on public.mandi_prices to anon, authenticated;

-- 3. Safe atomic article reaction / share / view counter RPC
create or replace function public.increment_article_reaction(
  p_article_id uuid,
  p_kind text
)
returns table (likes_count integer, dislikes_count integer, shares_count integer, views_count integer)
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_kind = 'like' then
    update public.articles set likes_count = likes_count + 1 where id = p_article_id and status = 'published';
  elsif p_kind = 'unlike' then
    update public.articles set likes_count = greatest(0, likes_count - 1) where id = p_article_id and status = 'published';
  elsif p_kind = 'dislike' then
    update public.articles set dislikes_count = dislikes_count + 1 where id = p_article_id and status = 'published';
  elsif p_kind = 'undislike' then
    update public.articles set dislikes_count = greatest(0, dislikes_count - 1) where id = p_article_id and status = 'published';
  elsif p_kind = 'share' then
    update public.articles set shares_count = shares_count + 1 where id = p_article_id and status = 'published';
  elsif p_kind = 'view' then
    update public.articles set views_count = views_count + 1 where id = p_article_id and status = 'published';
  else
    raise exception 'Invalid reaction kind: %', p_kind;
  end if;

  return query
    select a.likes_count, a.dislikes_count, a.shares_count, a.views_count
    from public.articles a
    where a.id = p_article_id;
end;
$$;

revoke execute on function public.increment_article_reaction(uuid, text) from public, anon, authenticated;
grant execute on function public.increment_article_reaction(uuid, text) to service_role;

-- 4. Safe atomic poll voting RPC (updates matching option inside polls.options jsonb)
create or replace function public.vote_poll(
  p_poll_id uuid,
  p_option_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated jsonb;
begin
  update public.polls p
  set options = (
    select jsonb_agg(
      case
        when elem->>'id' = p_option_id
          then jsonb_set(elem, '{votes}', to_jsonb(coalesce((elem->>'votes')::int, 0) + 1))
        else elem
      end
    )
    from jsonb_array_elements(p.options) as elem
  )
  where p.id = p_poll_id and p.is_active = true
  returning p.options into v_updated;

  return v_updated;
end;
$$;

revoke execute on function public.vote_poll(uuid, text) from public, anon, authenticated;
grant execute on function public.vote_poll(uuid, text) to service_role;

-- 5. Safe atomic sponsor banner impression / click counter RPC
create or replace function public.increment_banner_metric(
  p_banner_id uuid,
  p_kind text
)
returns table (impressions integer, clicks integer)
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_kind = 'impression' then
    update public.banners set impressions = impressions + 1 where id = p_banner_id and is_active = true;
  elsif p_kind = 'click' then
    update public.banners set clicks = clicks + 1 where id = p_banner_id and is_active = true;
  else
    raise exception 'Invalid banner metric kind: %', p_kind;
  end if;

  return query
    select b.impressions, b.clicks
    from public.banners b
    where b.id = p_banner_id;
end;
$$;

revoke execute on function public.increment_banner_metric(uuid, text) from public, anon, authenticated;
grant execute on function public.increment_banner_metric(uuid, text) to service_role;
