-- ==============================================================================
-- AT@NewsLo — Migration 011: Threaded Comment Replies & Self-Serve Local Ads
-- Project: nmnybpwgwkhdtoolmuxc
-- Safe, idempotent, RLS enabled, service_role / editor-admin protected.
-- ==============================================================================

-- 1. Threaded replies & likes on article_comments (matches Way2News CommentsActivity)
alter table public.article_comments
  add column if not exists parent_id uuid references public.article_comments(id) on delete cascade;

alter table public.article_comments
  add column if not exists likes_count integer not null default 0;

create index if not exists idx_comments_parent on public.article_comments(parent_id);

-- 2. Self-serve local advertiser booking requests (matches Way2News Ads_* flow)
create table if not exists public.ad_requests (
  id uuid primary key default gen_random_uuid(),
  business_name text not null,
  contact_name text not null,
  phone text not null,
  district_id text not null default 'markapur',
  mandal_id text not null default 'all',
  ad_format text not null default 'card' check (ad_format in ('card', 'full_image', 'video')),
  headline text not null,
  details text,
  media_url text,
  start_date date,
  end_date date,
  budget_inr integer not null default 500 check (budget_inr between 100 and 500000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'paid', 'rejected')),
  created_at timestamptz not null default now()
);

alter table public.ad_requests enable row level security;

drop policy if exists "editors read ad requests" on public.ad_requests;
create policy "editors read ad requests"
  on public.ad_requests for select using (public.is_editor_or_admin());

drop policy if exists "editors manage ad requests" on public.ad_requests;
create policy "editors manage ad requests"
  on public.ad_requests for update using (public.is_editor_or_admin());

-- Keep public writes routed through rate-limited /api/ads/request (service_role)
revoke insert, select, update, delete on table public.ad_requests from anon, authenticated;
grant all privileges on table public.ad_requests to service_role;
