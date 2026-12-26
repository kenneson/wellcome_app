-- Suspended accounts keep their data and money but can't act in the app.
alter table public.profiles
    add column if not exists suspended_at timestamptz,
    add column if not exists suspension_reason text,
    add column if not exists adult_confirmed_at timestamptz,
    add column if not exists terms_accepted_at timestamptz;

comment on column public.profiles.adult_confirmed_at is
    'When the person declared to be 18 or older. Null for accounts created before the app asked.';

alter type public."ReportTargetType" add value if not exists 'MESSAGE';
