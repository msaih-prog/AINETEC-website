-- Reminder counter per paper: shown in payments.html next to the "Remind"
-- button, incremented by payments-admin on every send.
alter table papers add column if not exists camera_ready_reminders_sent int not null default 0;
