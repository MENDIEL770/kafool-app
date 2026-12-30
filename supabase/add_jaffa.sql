-- Applied to production on 2026-12-30.
-- JAFFA (amax) payment pages: a CRM layer over CardCom. Server-only tables.
create table if not exists public.jaffa_pages (
  campaign_id uuid primary key references public.campaigns(id) on delete cascade,
  page_guid   text not null,               -- encrypted; whoever holds it can open and cancel deals
  updated_at  timestamptz not null default now()
);
-- What each payment page was opened for. JAFFA doesn't echo our own parameters back.
create table if not exists public.jaffa_checkouts (
  id               uuid primary key default gen_random_uuid(),
  campaign_id      uuid not null references public.campaigns(id) on delete cascade,
  low_profile_code text unique,
  amount           numeric not null,       -- one charge (the monthly amount of a standing order)
  months           int not null default 0,
  method           text not null,
  group_slug       text,
  anonymous        boolean not null default false,
  donor_name text, donor_phone text, donor_email text,
  recorded_at      timestamptz,
  created_at       timestamptz not null default now()
);
create index if not exists jaffa_checkouts_open on public.jaffa_checkouts (created_at) where recorded_at is null;
alter table public.jaffa_pages enable row level security;
alter table public.jaffa_checkouts enable row level security;
revoke all on public.jaffa_pages, public.jaffa_checkouts from anon, authenticated;
