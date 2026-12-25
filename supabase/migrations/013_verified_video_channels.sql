-- 013_verified_video_channels.sql
-- Disable ETV channels (YouTube embed blocked for third-party websites)
-- and upsert 6 verified embed-friendly official Telugu news channels.

update public.video_channels
set is_enabled = false,
    notes = 'Disabled: YouTube Content ID blocks third-party website embedding'
where channel_id in ('UCJi8M0hRKjz8SLPvJKEVTOg', 'UC6ickpgDIsltU_-8CbZaksQ');

insert into public.video_channels (channel_id, name, name_te, region, trust_tier, is_enabled, sort_order, notes)
values
  ('UCPXTXMecYqnRKNdqdVOGSFg', 'TV9 Telugu', 'టీవీ9 తెలుగు', 'ap', 'broadcaster', true, 1, 'Verified embed-friendly official YouTube channel'),
  ('UCumtYpCY26F6Jr3satUgMvA', 'NTV Telugu', 'ఎన్‌టీవీ తెలుగు', 'ap', 'broadcaster', true, 2, 'Verified embed-friendly official YouTube channel'),
  ('UCDCMjD1XIAsCZsYHNMGVcog', 'V6 News Telugu', 'వీ6 న్యూస్ తెలుగు', 'ts', 'broadcaster', true, 3, 'Verified embed-friendly official YouTube channel'),
  ('UCfymZbh17_3T_UhgjkQ9fRQ', '10TV News', '10టీవీ న్యూస్', 'ts', 'broadcaster', true, 4, 'Verified embed-friendly official YouTube channel'),
  ('UC_2irx_BQR7RsBKmUV9fePQ', 'ABN Telugu', 'ఏబీఎన్ తెలుగు', 'india', 'broadcaster', true, 5, 'Verified embed-friendly official YouTube channel'),
  ('UCAR3h_9fLV82N2FH4cE4RKw', 'TV5 News', 'టీవీ5 న్యూస్', 'ap', 'broadcaster', true, 6, 'Verified embed-friendly official YouTube channel')
on conflict (channel_id) do update
set name = excluded.name,
    name_te = excluded.name_te,
    region = excluded.region,
    is_enabled = true,
    sort_order = excluded.sort_order,
    notes = excluded.notes;
