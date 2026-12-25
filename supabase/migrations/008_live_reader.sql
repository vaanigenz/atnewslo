-- Apply after 007. Review the seed matches against the database before applying.
begin;
create table if not exists public.reader_places(
  id uuid primary key default gen_random_uuid(),
  mandal_id text not null references public.mandals(id),
  name_en text not null, name_te text not null, pin text not null,
  unique(mandal_id,name_en)
);
alter table public.reader_places enable row level security;
revoke all on public.reader_places from public,anon,authenticated;
grant select,insert,update on public.reader_places to service_role;
alter table public.articles add column if not exists place_id uuid references public.reader_places(id);
create index if not exists article_by_place on public.articles(place_id,published_at desc) where status='published';
create table if not exists public.browser_alerts (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  keys jsonb not null,
  mandal_id text not null default 'all'
);
alter table public.browser_alerts enable row level security;
revoke all on public.browser_alerts from public,anon,authenticated;
grant select,insert,update,delete on public.browser_alerts to service_role;
create index if not exists browser_alert_area on public.browser_alerts(mandal_id,id);
create index if not exists articles_edition_feed on public.articles(scope,state_id,published_at desc,id desc) where status='published';
create index if not exists articles_author_history on public.articles(author_id,created_at desc);
-- Editor and reporter writes must use the authenticated API.
revoke insert,update,delete on public.articles,public.content_reports,public.editorial_audit_logs from anon,authenticated;
grant select,insert,update on public.content_reports to service_role;
-- Historic importer labelled both Telangana feeds as Andhra Pradesh.
update public.articles set state_id='ts'
where scope='state' and state_id='ap' and source_type='partner_rss'
and source_name in ('The Hindu (Telangana)','The Hindu (Hyderabad)');
-- Retire bundled examples without deleting rows.
update public.articles set status='taken_down' where short_code in ('mkp01','cmb02','kng03')
  and source_name like '%(Sample)' and status='published';
update public.jobs set is_active=false where district_id='markapur' and (phone,title_en) in
 (('9000000000','AP District Apprentice Trainee'),('9000000001','Billing Executive, Main Road Clinic'),
 ('9000000002','Field Sales Executive (FMCG)'),('9000000003','Two-Wheeler Service Technician'),('9000000004','Registered Pharmacist (Shift Duty)'));
update public.events set is_active=false where district_id='markapur' and (title_en,venue) in
 (('Sri Lakshmi Chennakesava Swamy Utsavam','Main Temple, Markapuram'),('Free Eye Screening for Farmers','Govt Hospital Grounds, Kanigiri'),('Inter-College Cricket Cup','ZP Stadium, Giddalur'));
update public.banners set is_active=false where sponsor_name in ('Local Sponsor · Demo','Festival Wish · Demo');
update public.app_config set live_cricket_en='',live_cricket_te='' where live_cricket_en='CRICKET: IND 148/3 (15.4 ov) - Live updates in CMS';
update public.polls set is_active=false where question_en='Which Markapur issue should AT@NewsLo investigate first?' and district_id='markapur';
commit;
