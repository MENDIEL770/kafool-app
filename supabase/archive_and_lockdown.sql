-- Applied to production 2026-12-28 (recorded here for the repo).

-- 1. Visitors (anon key) can no longer read organization secrets.
do $$
declare cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'organizations'
    and column_name not in ('stripe_secret_key','stripe_webhook_secret','kesher_webhook_secret','whatsapp_config');
  execute 'revoke select on public.organizations from anon';
  execute format('grant select (%s) on public.organizations to anon', cols);
end$$;
-- NOTE: a new organizations column is NOT readable by anon until granted:
--   grant select (new_col) on public.organizations to anon;

-- 2. Archive instead of delete.
alter table public.organizations add column if not exists archived_at timestamptz;
alter table public.campaigns add column if not exists archived_at timestamptz;
create index if not exists campaigns_archived_at_idx on public.campaigns (archived_at) where archived_at is not null;
alter table public.donations drop constraint if exists donations_campaign_id_fkey;
alter table public.donations add constraint donations_campaign_id_fkey
  foreign key (campaign_id) references public.campaigns(id) on delete restrict;
alter table public.donations drop constraint if exists donations_org_id_fkey;
alter table public.donations add constraint donations_org_id_fkey
  foreign key (org_id) references public.organizations(id) on delete restrict;
alter table public.donations drop constraint if exists donations_payment_status_check;
alter table public.donations add constraint donations_payment_status_check
  check (payment_status = any (array['pending','completed','failed','refunded','archived']));
drop policy if exists donations_org_delete on public.donations;

-- 3. Visitors may only open a pending donation; admins insert within their org.
drop policy if exists donations_public_insert on public.donations;
create policy donations_anon_insert_pending on public.donations
  for insert to anon with check (payment_status = 'pending');
create policy donations_org_insert on public.donations
  for insert to authenticated with check (org_id = auth_org_id() or is_super_admin());
