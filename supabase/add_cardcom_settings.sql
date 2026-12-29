-- CardCom payment provider (per-organization). API v11 (JSON) LowProfile.
-- terminal is a plain identifier; api_name + api_password are encrypted (lib/crypto)
-- and must stay unreadable to anon (organizations uses column-level grants).
alter table public.organizations
  add column if not exists cardcom_terminal     text,
  add column if not exists cardcom_api_name     text,   -- encrypted
  add column if not exists cardcom_api_password text,   -- encrypted
  add column if not exists cardcom_active       boolean default false,
  add column if not exists cardcom_methods      jsonb not null default '{}'::jsonb;  -- { hok, bit, apple_pay, google_pay, future_date, receipt }

-- The public donation page needs to know which payment buttons to show.
grant select (cardcom_active, cardcom_methods) on public.organizations to anon;

-- payment_provider already allows any string (no CHECK constraint), so 'cardcom' is valid as-is.
