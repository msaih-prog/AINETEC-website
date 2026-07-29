-- "Site Control" panel in assignments.html: 3 switches that drive the
-- visibility of elements on the public pages, without ever touching the
-- HTML. All default to false so nothing changes on deploy.
alter table config add column if not exists show_extended_deadline_banner boolean not null default false;
alter table config add column if not exists show_programme boolean not null default false;
alter table config add column if not exists show_copyright_form_link boolean not null default false;
