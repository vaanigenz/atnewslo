-- ==============================================================================
-- AT@NewsLo — Comments Table + Live Read Grants + Sample Published Articles
-- Project: nmnybpwgwkhdtoolmuxc
-- Safe, idempotent, RLS enabled on every table.
-- ==============================================================================

create table if not exists public.article_comments (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.articles(id) on delete cascade,
  author_name text not null default 'Reader',
  body text not null,
  status text not null default 'visible' check (status in ('visible','hidden','flagged')),
  created_at timestamptz not null default now()
);

create index if not exists idx_comments_article on public.article_comments(article_id, created_at desc);

alter table public.article_comments enable row level security;

drop policy if exists "pub read visible comments" on public.article_comments;
create policy "pub read visible comments" on public.article_comments
  for select using (status = 'visible' or public.is_editor_or_admin());

drop policy if exists "pub insert comments" on public.article_comments;
create policy "pub insert comments" on public.article_comments
  for insert with check (char_length(body) between 1 and 600);

grant select, insert on table public.article_comments to anon, authenticated;

-- Seed 3 initial SAMPLE articles so the live Supabase feed + atn.co/ID Fact-Check work immediately
insert into public.articles (
  slug, short_code, scope, state_id, district_id, mandal_id, category,
  title_en, title_te, summary_en, summary_te, source_type, source_name,
  image_url, author_name, author_verified, sensitivity_flag, status,
  is_breaking, views_count, likes_count, published_at
) values
(
  'markapur-21-mandals-water-road-review', 'mkp01', 'local', 'ap', 'markapur', 'markapuram', 'Civic',
  'Drinking Water & Road Repair Review Across All 21 Markapur Mandals',
  'మార్కాపురం జిల్లా 21 మండలాల్లో తాగునీరు, రహదారుల మరమ్మత్తులపై సమీక్ష',
  'Officials reviewed rural water pipelines, drainage desilting, and patch repairs ahead of summer across Markapuram and Kanigiri divisions. Officers must submit pending ward lists within seven days. (Sample)',
  'మార్కాపురం, కనిగిరి డివిజన్లలోని 21 మండలాల్లో తాగునీటి పైప్‌లైన్లు, డ్రైనేజీ శుభ్రత, రహదారుల మరమ్మత్తులపై అధికారులు సమీక్ష నిర్వహించారు. (నమూనా)',
  'official_govt', 'District Release (Sample)',
  'https://images.unsplash.com/photo-1589829085413-56de8ae18c73?auto=format&fit=crop&w=1200&q=80',
  'Ramesh Reddy', true, 'normal', 'published', true, 4820, 312, now() - interval '18 minutes'
),
(
  'cumbum-giddalur-weather-advisory', 'cmb02', 'local', 'ap', 'markapur', 'cumbum', 'Weather',
  'Light Evening Showers Likely Around Cumbum, Bestavaripeta and Giddalur',
  'కంభం, బేస్తవారిపేట, గిద్దలూరు ప్రాంతాల్లో తేలికపాటి వర్షపు సూచన',
  'Temperatures stayed moderate with rising evening humidity. Farmers drying chilli or cotton outdoors are advised to keep tarpaulins handy for passing showers. (Sample)',
  'కంభం, గిద్దలూరు ప్రాంతాల్లో ఉష్ణోగ్రతలు సాధారణంగా ఉన్నాయి. రైతులు టార్పాలిన్లు సిద్ధంగా ఉంచుకోవాలని సూచించారు. (నమూనా)',
  'official_govt', 'IMD Bulletin (Sample)',
  'https://images.unsplash.com/photo-1504608524841-42fe6f032b4b?auto=format&fit=crop&w=1200&q=80',
  'Suresh Naidu', true, 'normal', 'published', false, 3190, 204, now() - interval '42 minutes'
),
(
  'kanigiri-assembly-accountability-brief', 'kng03', 'local', 'ap', 'markapur', 'kanigiri', 'Politics',
  'Fact-Check: Status of Rural Bus Shelter and Water Tank Budgets',
  'ఫాక్ట్-చెక్: కనిగిరి గ్రామీణ బస్ షెల్టర్, నీటి ట్యాంక్ నిధుల స్థితి',
  'Public tender notices confirm Phase-1 funds cleared last quarter while contractors await final site clearance at three junctions. Right of reply requested. (Sample)',
  'ప్రభుత్వ టెండర్ పత్రాల ప్రకారం ఫేజ్-1 నిధులు మంజూరయ్యాయి; మూడు కూడళ్లలో స్థల అనుమతి ప్రక్రియ కొనసాగుతోంది. (నమూనా)',
  'verified_2source', 'Public Tender Record (Sample)',
  'https://images.unsplash.com/photo-1541872703-74c5e44368f9?auto=format&fit=crop&w=1200&q=80',
  'Anusha Devi', true, 'politics_election', 'published', false, 6410, 589, now() - interval '1 hour'
)
on conflict (slug) do nothing;
