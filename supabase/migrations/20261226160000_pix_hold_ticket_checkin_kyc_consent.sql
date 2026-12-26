alter type public."NotificationType" add value if not exists 'ACCOUNT_SECURITY';

-- When an existing payout key was replaced. Withdrawals wait 24 hours after it.
-- Null means the first key was never replaced.
alter table public.profiles
    add column if not exists pix_key_changed_at timestamptz,
    add column if not exists kyc_consent_at timestamptz;

comment on column public.profiles.kyc_consent_at is
    'When the person agreed to facial comparison in the last identity submission. Null for app versions that did not ask.';

-- A ticket opens the door once.
alter table public.event_participants
    add column if not exists checked_in_at timestamptz,
    add column if not exists checked_in_by uuid references public.profiles (id) on delete set null;
