-- Adds the "Hors Sujet" (out of scope) decision — a paper rejected without going through
-- reviewers — plus an optional chair remark appended to the decision email.
-- Paste into Supabase → SQL Editor → New query → Run.

alter table papers add column if not exists decision_remark text;

alter table papers drop constraint if exists papers_decision_check;
alter table papers add constraint papers_decision_check
  check (decision in ('Accepted','Rejected','Hors_Sujet'));
