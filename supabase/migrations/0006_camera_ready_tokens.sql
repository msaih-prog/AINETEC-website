-- Participant origin (to pick the right camera-ready link) + the 4 configurable
-- camera-ready tokens, stored in the config table (single row id=1).
-- Paste into Supabase → SQL Editor → New query → Run.

alter table papers add column if not exists participant_origin text
  check (participant_origin in ('Moroccan', 'International'));

alter table config add column if not exists camera_ready_token_oral_moroccan text;
alter table config add column if not exists camera_ready_token_oral_international text;
alter table config add column if not exists camera_ready_token_poster_moroccan text;
alter table config add column if not exists camera_ready_token_poster_international text;

-- Then fill in the 4 tokens (any random strings you choose, used as
-- camera-ready.html?token=...) :
-- update config set
--   camera_ready_token_oral_moroccan = 'TOKEN1',
--   camera_ready_token_oral_international = 'TOKEN2',
--   camera_ready_token_poster_moroccan = 'TOKEN3',
--   camera_ready_token_poster_international = 'TOKEN4'
-- where id = 1;
