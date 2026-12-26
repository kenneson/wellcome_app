-- Kind of place where the event happens. Null for events created before this
-- field existed and by app versions that do not send it.
alter table public.events
    add column if not exists venue_type text,
    add column if not exists venue_permission_confirmed_at timestamptz;

alter table public.events
    drop constraint if exists events_venue_type_valid;
alter table public.events
    add constraint events_venue_type_valid
        check (venue_type is null or venue_type in ('CONDO', 'RENTED', 'OUTDOOR', 'HOME'));

comment on column public.events.venue_type is
    'CONDO: shared area of a condominium; RENTED: rented or partner venue; OUTDOOR: park or open area; HOME: host home.';
comment on column public.events.venue_permission_confirmed_at is
    'When the host declared having permission to use the place. Null for HOME and for legacy events.';
