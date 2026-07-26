-- Adds the "Accepted (Poster)" decision: paper accepted for a poster presentation,
-- not published in the Springer LNCS proceedings.
-- Paste into Supabase → SQL Editor → New query → Run.

alter table papers drop constraint if exists papers_decision_check;
alter table papers add constraint papers_decision_check
  check (decision in ('Accepted','Rejected','Hors_Sujet','Accepted_Poster'));
