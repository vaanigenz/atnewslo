-- 012_video_sources.sql
-- Approved YouTube video channel whitelist managed from /admin (1-click ON/OFF toggle).
-- Allows pausing or removing any external channel instantly with zero redeploy,
-- and prioritizing official public broadcasters or written-permission partner channels.

create table if not exists public.video_channels (
  id uuid primary key default gen_random_uuid(),
  channel_id text not null unique check (channel_id ~ '^UC[a-zA-Z0-9_-]{22}$'),
  name text not null,
  name_te text not null,
  region text not null default 'ap' check (region in ('ap', 'ts', 'india')),
  trust_tier text not null default 'broadcaster' check (trust_tier in ('official_public', 'partner', 'broadcaster')),
  is_enabled boolean not null default true,
  sort_order integer not null default 10,
  notes text,
  created_at timestamptz not null default now()
);

alter table public.video_channels enable row level security;

drop policy if exists "public read enabled video channels" on public.video_channels;
create policy "public read enabled video channels"
  on public.video_channels
  for select
  using (is_enabled = true);

drop policy if exists "editors manage video channels" on public.video_channels;
create policy "editors manage video channels"
  on public.video_channels
  for all
  using (public.is_editor_or_admin())
  with check (public.is_editor_or_admin());

grant select on public.video_channels to anon, authenticated;
grant all on public.video_channels to service_role;

insert into public.video_channels (channel_id, name, name_te, region, trust_tier, is_enabled, sort_order, notes)
values
  ('UCJi8M0hRKjz8SLPvJKEVTOg', 'ETV Andhra Pradesh', 'ఈటీవీ ఆంధ్రప్రదేశ్', 'ap', 'broadcaster', true, 1, 'Verified official YouTube embed'),
  ('UC6ickpgDIsltU_-8CbZaksQ', 'ETV Telangana', 'ఈటీవీ తెలంగాణ', 'ts', 'broadcaster', true, 2, 'Verified official YouTube embed'),
  ('UCPXTXMecYqnRKNdqdVOGSFg', 'TV9 Telugu', 'టీవీ9 తెలుగు', 'india', 'broadcaster', true, 3, 'Verified official YouTube embed')
on conflict (channel_id) do nothing;
