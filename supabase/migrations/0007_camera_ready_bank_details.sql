-- Bank details shown on camera-ready.html depending on the participant's
-- origin (Moroccan → Moroccan RIB, International → US LLC bank details).
-- Stored as plain HTML (<p> paragraphs), rendered as-is on the page.
-- Paste into Supabase → SQL Editor → New query → Run, then fill in both
-- columns with the real bank details.

alter table config add column if not exists bank_details_moroccan text;
alter table config add column if not exists bank_details_international text;

-- Example (replace with real details):
-- update config set
--   bank_details_moroccan = '<p><strong>Account Holder:</strong> ...</p><p><strong>Bank:</strong> ...</p><p><strong>RIB:</strong> ...</p><p><strong>IBAN:</strong> ...</p><p><strong>SWIFT/BIC:</strong> ...</p>',
--   bank_details_international = '<p><strong>Account Holder:</strong> ...</p><p><strong>Bank Name:</strong> ...</p><p><strong>Account Number:</strong> ...</p><p><strong>Routing Number (ABA):</strong> ...</p><p><strong>SWIFT/BIC:</strong> ...</p>'
-- where id = 1;
