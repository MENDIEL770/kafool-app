-- Applied to production on 2026-12-29.
-- Self-registration (onboarding) doesn't choose a provider; without a default it failed.
alter table public.organizations alter column payment_provider set default 'kesher';
