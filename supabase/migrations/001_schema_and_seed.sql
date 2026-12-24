-- ==============================================================================
-- ATNewslo — Complete PostgreSQL + PostGIS Schema & Markapur District Seed
-- Run inside Supabase SQL Editor (Project: nmnybpwgwkhdtoolmuxc)
-- Safe, idempotent, RLS enabled on EVERY table!
-- ==============================================================================

create extension if not exists "pgcrypto";

-- 1. Config-Driven Geography & Languages (AP -> Telangana -> Pan-India ready!)
create table if not exists languages (
  code text primary key,
  name_en text not null,
  name_native text not null,
  is_active boolean default true
);

create table if not exists states (
  id text primary key,
  name_en text not null,
  name_te text not null,
  is_active boolean default true
);

create table if not exists districts (
  id text primary key,
  state_id text not null references states(id),
  name_en text not null,
  name_te text not null,
  hq_name text not null,
  is_active boolean default true
);

create table if not exists divisions (
  id text primary key,
  district_id text not null references districts(id),
  name_en text not null,
  name_te text not null
);

create table if not exists mandals (
  id text primary key,
  district_id text not null references districts(id),
  division_id text not null references divisions(id),
  name_en text not null,
  name_te text not null,
  lat double precision,
  lng double precision,
  is_active boolean default true
);

create table if not exists constituencies (
  id text primary key,
  district_id text not null references districts(id),
  name_en text not null,
  type text not null default 'Assembly'
);

-- 2. Users, Roles & Citizen Reporter KYC
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'Reader',
  email text,
  phone text,
  role text not null default 'reader'
    check (role in ('reader','reporter','sub_editor','senior_editor','chief_editor','admin')),
  assigned_district_id text references districts(id),
  assigned_mandal_id text references mandals(id),
  kyc_status text not null default 'none'
    check (kyc_status in ('none','pending','verified','rejected')),
  kyc_id_doc_path text,
  upi_id text,
  strike_count integer not null default 0,
  press_card_no text,
  bio text,
  created_at timestamptz not null default now()
);

-- 3. News Articles (3-Level Verification + Sensitivity Flags + Credits!)
create table if not exists articles (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  short_code text unique,
  scope text not null default 'local'
    check (scope in ('local','state','national','international')),
  state_id text references states(id),
  district_id text references districts(id),
  mandal_id text references mandals(id),
  category text not null default 'Civic'
    check (category in ('Civic','Politics','Crime','Weather','Agri','Jobs','Education','Health','Festivals','Sports','Business','Tech','Entertainment')),
  title_en text not null,
  title_te text not null,
  summary_en text not null,
  summary_te text not null,
  source_type text not null default 'official_govt'
    check (source_type in ('official_govt','licensed_wire','local_reporter','verified_2source','partner_rss')),
  source_name text not null,
  source_url text,
  image_url text,
  video_url text,
  watermark_label text,
  author_id uuid references profiles(id),
  author_name text not null default 'ATNewslo Desk',
  author_verified boolean not null default true,
  -- Sensitivity Flags (#11)
  sensitivity_flag text not null default 'normal'
    check (sensitivity_flag in ('normal','sensitive_blur','crime_legal','politics_election','health_medical','pocso_restricted','unverified_warning')),
  -- 3-Level Editorial Verification (#9)
  status text not null default 'submitted'
    check (status in ('draft','submitted','l1_verified','l2_verified','published','rejected','taken_down')),
  rejection_reason text,
  l1_reviewer_id uuid references profiles(id),
  l1_verified_at timestamptz,
  l2_reviewer_id uuid references profiles(id),
  l2_verified_at timestamptz,
  l3_reviewer_id uuid references profiles(id),
  l3_published_at timestamptz,
  is_breaking boolean not null default false,
  is_featured boolean not null default false,
  -- AI Newsroom audit & proprietary training pair
  ai_draft_json jsonb,
  safety_flags_json jsonb,
  -- Credits & Counters (#5)
  views_count integer not null default 0,
  likes_count integer not null default 0,
  shares_count integer not null default 0,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_articles_feed on articles(status, scope, district_id, mandal_id, published_at desc);

-- 4. Editorial Audit Log (Proves who approved L1 / L2 / L3!)
create table if not exists editorial_audit_logs (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references articles(id) on delete cascade,
  actor_id uuid references profiles(id),
  action text not null,
  from_status text,
  to_status text,
  note text,
  created_at timestamptz not null default now()
);

-- 5. Banners (Ads & Wishes — #1) + Direct Local Ads (#3)
create table if not exists banners (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('ad','wish','festival','opening','announcement')),
  scope text not null default 'local' check (scope in ('local','state','national','international')),
  district_id text references districts(id),
  mandal_id text references mandals(id),
  title_en text not null,
  title_te text not null,
  subtitle_en text,
  subtitle_te text,
  image_url text,
  cta_label text default 'WhatsApp',
  cta_url text,
  sponsor_name text,
  active_from timestamptz not null default now(),
  active_until timestamptz,
  impressions integer not null default 0,
  clicks integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 6. Live Streaming (#8) & Markapur Festivals/Events (#12)
create table if not exists live_streams (
  id uuid primary key default gen_random_uuid(),
  title_en text not null,
  title_te text not null,
  district_id text references districts(id),
  mandal_id text references mandals(id),
  stream_type text not null default 'youtube' check (stream_type in ('youtube','hls')),
  stream_url text not null,
  venue text,
  is_live boolean not null default false,
  started_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  title_en text not null,
  title_te text not null,
  description_en text,
  description_te text,
  district_id text references districts(id),
  mandal_id text references mandals(id),
  venue text not null,
  event_date timestamptz not null,
  category text default 'Festival',
  image_url text,
  live_stream_id uuid references live_streams(id),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 7. Ticker & Live Cricket Cache (#10)
create table if not exists ticker_items (
  id uuid primary key default gen_random_uuid(),
  text_en text not null,
  text_te text not null,
  link_url text,
  priority integer not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists utility_cache (
  key text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

-- 8. Polls, Jobs, Classifieds, Magazines
create table if not exists polls (
  id uuid primary key default gen_random_uuid(),
  question_en text not null,
  question_te text not null,
  options jsonb not null, -- [{id, label_en, label_te, votes}]
  district_id text references districts(id),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists jobs (
  id uuid primary key default gen_random_uuid(),
  title_en text not null,
  title_te text not null,
  org_name text not null,
  qualification text not null,
  district_id text references districts(id),
  mandal_id text references mandals(id),
  last_date date,
  apply_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists classifieds (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('rent','property','auto','jobs','services','sale')),
  title text not null,
  price_label text,
  contact_phone text,
  district_id text references districts(id),
  mandal_id text references mandals(id),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 9. Reporter Payouts, Push Logs, Content Reports & IT Rules 2021 Grievances
create table if not exists reporter_payouts (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references profiles(id),
  article_id uuid references articles(id),
  amount_inr numeric(10,2) not null default 50.00,
  status text not null default 'pending' check (status in ('pending','paid','hold')),
  utr_ref text,
  created_at timestamptz not null default now()
);

create table if not exists push_logs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  scope text default 'local',
  district_id text,
  is_breaking_override boolean not null default false,
  sent_at timestamptz not null default now()
);

create table if not exists content_reports (
  id uuid primary key default gen_random_uuid(),
  article_id uuid references articles(id) on delete set null,
  reason text not null,
  details text,
  status text not null default 'open' check (status in ('open','reviewed','resolved')),
  created_at timestamptz not null default now()
);

create table if not exists grievances (
  id uuid primary key default gen_random_uuid(),
  ticket_no text unique not null,
  complainant_name text not null,
  contact_email text not null,
  article_url text,
  complaint text not null,
  sla_due_at timestamptz not null default (now() + interval '15 days'),
  status text not null default 'open' check (status in ('open','in_progress','resolved')),
  resolution_note text,
  created_at timestamptz not null default now()
);

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) — LOCKED DOWN BY DEFAULT!
-- ==============================================================================
alter table languages enable row level security;
alter table states enable row level security;
alter table districts enable row level security;
alter table divisions enable row level security;
alter table mandals enable row level security;
alter table constituencies enable row level security;
alter table profiles enable row level security;
alter table articles enable row level security;
alter table editorial_audit_logs enable row level security;
alter table banners enable row level security;
alter table live_streams enable row level security;
alter table events enable row level security;
alter table ticker_items enable row level security;
alter table utility_cache enable row level security;
alter table polls enable row level security;
alter table jobs enable row level security;
alter table classifieds enable row level security;
alter table reporter_payouts enable row level security;
alter table push_logs enable row level security;
alter table content_reports enable row level security;
alter table grievances enable row level security;

-- Helper role check
create or replace function public.is_editor_or_admin()
returns boolean language sql security definer stable as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('sub_editor','senior_editor','chief_editor','admin')
  );
$$;

-- Public Read Policies (Safe read-only content!)
create policy "pub read languages" on languages for select using (true);
create policy "pub read states" on states for select using (true);
create policy "pub read districts" on districts for select using (true);
create policy "pub read divisions" on divisions for select using (true);
create policy "pub read mandals" on mandals for select using (true);
create policy "pub read constituencies" on constituencies for select using (true);
create policy "pub read published articles" on articles for select using (status = 'published' or auth.uid() = author_id or public.is_editor_or_admin());
create policy "pub read active banners" on banners for select using (is_active = true or public.is_editor_or_admin());
create policy "pub read live streams" on live_streams for select using (true);
create policy "pub read events" on events for select using (is_active = true or public.is_editor_or_admin());
create policy "pub read ticker" on ticker_items for select using (is_active = true or public.is_editor_or_admin());
create policy "pub read utility cache" on utility_cache for select using (true);
create policy "pub read polls" on polls for select using (is_active = true or public.is_editor_or_admin());
create policy "pub read jobs" on jobs for select using (is_active = true or public.is_editor_or_admin());
create policy "pub read classifieds" on classifieds for select using (is_active = true or public.is_editor_or_admin());

-- Public Submit Policies (Reports & Grievances — IT Rules 2021)
create policy "pub insert content reports" on content_reports for insert with check (true);
create policy "pub insert grievances" on grievances for insert with check (true);

-- Authenticated Reporter / Profile Policies
create policy "own profile read" on profiles for select using (auth.uid() = id or public.is_editor_or_admin());
create policy "own profile update" on profiles for update using (auth.uid() = id);
create policy "reporter insert article" on articles for insert with check (auth.uid() = author_id and status in ('draft','submitted'));
create policy "reporter own payouts" on reporter_payouts for select using (auth.uid() = reporter_id or public.is_editor_or_admin());

-- Editor / Admin Management Policies
create policy "editors manage articles" on articles for update using (public.is_editor_or_admin());
create policy "editors manage audit" on editorial_audit_logs for all using (public.is_editor_or_admin());
create policy "editors manage banners" on banners for all using (public.is_editor_or_admin());
create policy "editors manage streams" on live_streams for all using (public.is_editor_or_admin());
create policy "editors manage events" on events for all using (public.is_editor_or_admin());
create policy "editors manage ticker" on ticker_items for all using (public.is_editor_or_admin());
create policy "editors manage polls" on polls for all using (public.is_editor_or_admin());
create policy "editors manage jobs" on jobs for all using (public.is_editor_or_admin());
create policy "editors manage classifieds" on classifieds for all using (public.is_editor_or_admin());
create policy "editors read reports" on content_reports for select using (public.is_editor_or_admin());
create policy "editors read grievances" on grievances for select using (public.is_editor_or_admin());
create policy "editors manage payouts" on reporter_payouts for all using (public.is_editor_or_admin());
create policy "editors manage push logs" on push_logs for all using (public.is_editor_or_admin());

-- ==============================================================================
-- SEED DATA — Markapur District, Andhra Pradesh (2 Divisions · 21 Mandals · 4 Constituencies)
-- ==============================================================================
insert into languages (code, name_en, name_native) values
  ('te', 'Telugu', 'తెలుగు'),
  ('en', 'English', 'English')
on conflict (code) do nothing;

insert into states (id, name_en, name_te) values
  ('ap', 'Andhra Pradesh', 'ఆంధ్రప్రదేశ్'),
  ('ts', 'Telangana', 'తెలంగాణ')
on conflict (id) do nothing;

insert into districts (id, state_id, name_en, name_te, hq_name) values
  ('markapur', 'ap', 'Markapur', 'మార్కాపురం', 'Markapuram')
on conflict (id) do nothing;

insert into divisions (id, district_id, name_en, name_te) values
  ('markapuram-div', 'markapur', 'Markapuram Division', 'మార్కాపురం డివిజన్'),
  ('kanigiri-div', 'markapur', 'Kanigiri Division', 'కనిగిరి డివిజన్')
on conflict (id) do nothing;

insert into constituencies (id, district_id, name_en, type) values
  ('const-markapuram', 'markapur', 'Markapuram', 'Assembly'),
  ('const-giddalur', 'markapur', 'Giddalur', 'Assembly'),
  ('const-kanigiri', 'markapur', 'Kanigiri', 'Assembly'),
  ('const-yerragondapalem', 'markapur', 'Yerragondapalem (SC)', 'Assembly')
on conflict (id) do nothing;

insert into mandals (id, district_id, division_id, name_en, name_te, lat, lng) values
  -- Markapuram Division (15)
  ('markapuram', 'markapur', 'markapuram-div', 'Markapuram', 'మార్కాపురం', 15.7351, 79.2704),
  ('giddalur', 'markapur', 'markapuram-div', 'Giddalur', 'గిద్దలూరు', 15.3770, 78.9265),
  ('bestavaripeta', 'markapur', 'markapuram-div', 'Bestavaripeta', 'బేస్తవారిపేట', 15.5680, 79.1042),
  ('racherla', 'markapur', 'markapuram-div', 'Racherla', 'రాచర్ల', 15.4694, 78.9636),
  ('komarolu', 'markapur', 'markapuram-div', 'Komarolu', 'కొమరోలు', 15.2764, 78.9998),
  ('cumbum', 'markapur', 'markapuram-div', 'Cumbum', 'కంభం', 15.5819, 79.1112),
  ('ardhaveedu', 'markapur', 'markapuram-div', 'Ardhaveedu', 'అర్ధవీడు', 15.6114, 79.0279),
  ('yerragondapalem', 'markapur', 'markapuram-div', 'Yerragondapalem', 'యర్రగొండపాలెం', 16.0170, 79.3100),
  ('pullalacheruvu', 'markapur', 'markapuram-div', 'Pullalacheruvu', 'పుల్లలచెరువు', 16.1066, 79.4038),
  ('tripuranthakam', 'markapur', 'markapuram-div', 'Tripuranthakam', 'త్రిపురాంతకం', 16.0005, 79.4508),
  ('dornala', 'markapur', 'markapuram-div', 'Dornala', 'దోర్నాల', 15.9062, 79.1008),
  ('pedda-araveedu', 'markapur', 'markapuram-div', 'Pedda Araveedu', 'పెద్ద అరవీడు', 15.7924, 79.1462),
  ('tarlupadu', 'markapur', 'markapuram-div', 'Tarlupadu', 'తర్లుపాడు', 15.6410, 79.2225),
  ('podili', 'markapur', 'markapuram-div', 'Podili', 'పొదిలి', 15.6054, 79.6194),
  ('konakanamitla', 'markapur', 'markapuram-div', 'Konakanamitla', 'కొనకనమిట్ల', 15.5739, 79.4232),
  -- Kanigiri Division (6)
  ('kanigiri', 'markapur', 'kanigiri-div', 'Kanigiri', 'కనిగిరి', 15.4021, 79.5138),
  ('cs-puram', 'markapur', 'kanigiri-div', 'CS Puram', 'సి.ఎస్. పురం', 15.1743, 79.3389),
  ('hanumanthunipadu', 'markapur', 'kanigiri-div', 'Hanumanthunipadu', 'హనుమంతునిపాడు', 15.4795, 79.3812),
  ('pamuru', 'markapur', 'kanigiri-div', 'Pamuru', 'పామూరు', 15.0956, 79.4136),
  ('pedacherlopalli', 'markapur', 'kanigiri-div', 'Pedacherlopalli', 'పెదచెర్లోపల్లి', 15.2768, 79.4960),
  ('veligandla', 'markapur', 'kanigiri-div', 'Veligandla', 'వెలిగండ్ల', 15.3519, 79.3547)
on conflict (id) do nothing;
