-- ==============================================================================
-- AT@NewsLo Migration 004 — Zero-Cost Live Modules (Reuses 001 tables cleanly!)
-- Safe to re-run (idempotent). Includes explicit GRANTs (Auto-grant is OFF).
-- Paste into Supabase SQL Editor (nmnybpwgwkhdtoolmuxc) and click RUN.
-- ==============================================================================

-- 1. Extend existing public.jobs table with optional mobile display columns
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Govt';
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS salary TEXT NOT NULL DEFAULT 'As per norms';
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS location TEXT NOT NULL DEFAULT 'Markapur';
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS posted_ago TEXT NOT NULL DEFAULT 'Today';

-- 2. Single-row live newsroom config (admin-editable cricket score & stream URL)
CREATE TABLE IF NOT EXISTS public.app_config (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  live_cricket_en TEXT NOT NULL DEFAULT '',
  live_cricket_te TEXT NOT NULL DEFAULT '',
  is_stream_live BOOLEAN NOT NULL DEFAULT FALSE,
  live_stream_title TEXT NOT NULL DEFAULT 'Markapuram Town Live Desk',
  live_stream_url TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Anonymous Push Tokens (Expo Push / FCM — ready for ₹0 breaking alerts)
CREATE TABLE IF NOT EXISTS public.push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expo_push_token TEXT UNIQUE NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('ios', 'android', 'web')),
  mandal_id TEXT NOT NULL DEFAULT 'all',
  alerts_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS on new tables (001 tables already have RLS enabled)
ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_app_config" ON public.app_config;
CREATE POLICY "public_read_app_config" ON public.app_config FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "public_insert_push_tokens" ON public.push_tokens;
CREATE POLICY "public_upsert_push_tokens" ON public.push_tokens FOR INSERT WITH CHECK (TRUE);

-- Explicit GRANTs required because Supabase Auto-grant is OFF
GRANT SELECT ON public.app_config, public.jobs, public.events, public.banners, public.polls, public.live_streams, public.ticker_items TO anon, authenticated;
GRANT INSERT ON public.push_tokens TO anon, authenticated;

-- Seed single app_config row
INSERT INTO public.app_config (id, live_cricket_en, live_cricket_te, is_stream_live, live_stream_title, live_stream_url)
VALUES (
  1,
  'CRICKET: IND 148/3 (15.4 ov) - Live updates in CMS',
  'క్రికెట్: భారత్ 148/3 (15.4 ఓవర్లు) - లైవ్ అప్‌డేట్స్',
  FALSE,
  'Markapuram Town Live Desk',
  ''
)
ON CONFLICT (id) DO NOTHING;

-- Seed starter Jobs into existing public.jobs (uses 001 org_name + new columns)
INSERT INTO public.jobs (category, title_en, title_te, org_name, qualification, salary, location, phone, posted_ago, district_id)
SELECT v.category, v.title_en, v.title_te, v.org_name, v.qualification, v.salary, v.location, v.phone, v.posted_ago, 'markapur'
FROM (VALUES
  ('Govt', 'AP District Apprentice Trainee', 'ఏపీ జిల్లా అప్రెంటిస్ ట్రైనీ', 'State Skill Corp', 'ITI / Diploma / Degree', '₹12,000 - ₹15,000 / mo', 'Markapur', '9000000000', 'Today'),
  ('Medical', 'Billing Executive, Main Road Clinic', 'బిల్లింగ్ ఎగ్జిక్యూటివ్', 'Markapuram Care', 'Inter / Degree + Computer', '₹14,000 - ₹18,000 / mo', 'Markapuram', '9000000001', 'Today'),
  ('Sales', 'Field Sales Executive (FMCG)', 'ఫీల్డ్ సేల్స్ ఎగ్జిక్యూటివ్', 'Balaji Distributors', 'Inter + Bike', '₹15,000 + Incentives', 'Cumbum & Giddalur', '9000000002', 'Today'),
  ('Automobile', 'Two-Wheeler Service Technician', 'టూ-వీలర్ సర్వీస్ టెక్నీషియన్', 'Sri Rama Motors', 'ITI Mechanic', '₹13,500 - ₹19,000 / mo', 'Kanigiri', '9000000003', '1d ago'),
  ('Pharmacy', 'Registered Pharmacist (Shift Duty)', 'రిజిస్టర్డ్ ఫార్మసిస్ట్', 'Janani Medicals', 'D.Pharm / B.Pharm', '₹18,000 - ₹24,000 / mo', 'Podili', '9000000004', '1d ago')
) AS v(category, title_en, title_te, org_name, qualification, salary, location, phone, posted_ago)
WHERE NOT EXISTS (SELECT 1 FROM public.jobs LIMIT 1);

-- Seed starter Markapur Events into existing public.events
INSERT INTO public.events (category, district_id, mandal_id, title_en, title_te, venue, event_date)
SELECT v.category, 'markapur', v.mandal_id, v.title_en, v.title_te, v.venue, NOW() + (v.days || ' days')::INTERVAL
FROM (VALUES
  ('Festival', 'markapuram', 'Sri Lakshmi Chennakesava Swamy Utsavam', 'శ్రీ లక్ష్మీ చెన్నకేశవ స్వామి బ్రహ్మోత్సవాలు', 'Main Temple, Markapuram', '3'),
  ('Health Camp', 'kanigiri', 'Free Eye Screening for Farmers', 'రైతులకు ఉచిత కంటి పరీక్ష శిబిరం', 'Govt Hospital Grounds, Kanigiri', '5'),
  ('Sports', 'giddalur', 'Inter-College Cricket Cup', 'ఇంటర్-కాలేజ్ క్రికెట్ కప్', 'ZP Stadium, Giddalur', '8')
) AS v(category, mandal_id, title_en, title_te, venue, days)
WHERE NOT EXISTS (SELECT 1 FROM public.events LIMIT 1);

-- Seed starter Sponsored Ads & Festival Wishes into existing public.banners
INSERT INTO public.banners (kind, scope, district_id, sponsor_name, title_en, title_te, subtitle_en, subtitle_te, cta_label)
SELECT v.kind, 'local', 'markapur', v.sponsor_name, v.title_en, v.title_te, v.subtitle_en, v.subtitle_te, v.cta_label
FROM (VALUES
  ('ad', 'Local Sponsor · Demo', 'Sri Lakshmi Diagnostics, Markapuram', 'శ్రీ లక్ష్మి డయాగ్నస్టిక్స్, మార్కాపురం', 'Full-body checkup @ ₹799 · Main Road · Home sample collection', 'పూర్తి ఆరోగ్య పరీక్ష ₹799 · మెయిన్ రోడ్ · హోమ్ శాంపిల్ సేవ', 'Share on WhatsApp'),
  ('wish', 'Festival Wish · Demo', 'Warm Sankranti Wishes to Giddalur', 'గిద్దలూరు ప్రజలకు సంక్రాంతి శుభాకాంక్షలు', 'From Padmavathi Jewellers & Family · Main Bazar, Giddalur', 'పద్మావతి జ్యువెలర్స్ & కుటుంబం · మెయిన్ బజార్', 'Share Wish')
) AS v(kind, sponsor_name, title_en, title_te, subtitle_en, subtitle_te, cta_label)
WHERE NOT EXISTS (SELECT 1 FROM public.banners LIMIT 1);

-- Seed starter Poll into existing public.polls (uses label_en / label_te per 001 comment)
INSERT INTO public.polls (district_id, question_en, question_te, options, is_active)
SELECT
  'markapur',
  'Which Markapur issue should AT@NewsLo investigate first?',
  'మార్కాపురంలో ముందుగా పరిశోధించాల్సిన ప్రధాన సమస్య ఏది?',
  '[
    {"id":"o1","label_en":"Drinking water & irrigation","label_te":"తాగునీరు & సాగునీరు","votes":642},
    {"id":"o2","label_en":"Roads & bus connectivity","label_te":"రోడ్లు & బస్సు సౌకర్యాలు","votes":418},
    {"id":"o3","label_en":"Local youth jobs & colleges","label_te":"యువత ఉద్యోగాలు & కళాశాలలు","votes":509}
  ]'::jsonb,
  TRUE
WHERE NOT EXISTS (SELECT 1 FROM public.polls LIMIT 1);
