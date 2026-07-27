-- camera-ready.html is a public page (no admin session): it needs to read
-- the config table (camera-ready tokens + bank details) to know which form
-- to display. Nothing secret lives there — the 4 tokens are meant to be
-- shared (one per category, not per person) and the bank details are meant
-- to be shown publicly. Writes (insert/update/delete) stay admin-only via
-- the existing "admins full access config" policy.
-- Paste into Supabase → SQL Editor → New query → Run.

create policy "public can read config" on config for select
  using (true);
