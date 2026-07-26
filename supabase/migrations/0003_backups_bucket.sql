-- Backup bucket for assignments.html (papers + assignments).
-- Only one backup at a time: "backup.json" is always overwritten (upsert)
-- by the page, never accumulated — no periodic cleanup needed.
-- Paste into Supabase → SQL Editor → New query → Run.

insert into storage.buckets (id, name, public) values
  ('backups', 'backups', false);

create policy "admins access backups bucket" on storage.objects for all
  using (bucket_id = 'backups' and exists (select 1 from admins where user_id = auth.uid()))
  with check (bucket_id = 'backups' and exists (select 1 from admins where user_id = auth.uid()));
