-- Applied to production on 2026-12-29.

-- 1. A user may not give themselves a role or move themselves into another organization.
create or replace function public.guard_profile_privileges() returns trigger language plpgsql set search_path = public as $$
begin
  -- Server (service role) and database-owner code is trusted; so is a super-admin.
  if current_user not in ('anon','authenticated') or is_super_admin() then return new; end if;
  if tg_op = 'INSERT' then
    if new.role = 'super_admin' then raise exception 'role not allowed' using errcode='42501'; end if;
    if new.org_id is not null and new.org_id is distinct from auth_org_id()
       and not exists (select 1 from organizations o where o.id = new.org_id and o.owner_id = auth.uid()) then
      raise exception 'organization not allowed' using errcode='42501'; end if;
    return new;
  end if;
  if new.role is distinct from old.role then raise exception 'role change not allowed' using errcode='42501'; end if;
  -- Onboarding: a user without an organization links to the one they just opened.
  if new.org_id is distinct from old.org_id
     and not (old.org_id is null and exists (select 1 from organizations o where o.id = new.org_id and o.owner_id = auth.uid())) then
    raise exception 'organization change not allowed' using errcode='42501'; end if;
  return new;
end $$;
drop trigger if exists guard_profile_privileges on public.profiles;
create trigger guard_profile_privileges before insert or update on public.profiles
  for each row execute function public.guard_profile_privileges();

-- 2. Sign-up metadata is written by the browser: it must never make a super-admin.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    case when new.raw_user_meta_data->>'role' = 'super_admin' then 'admin'
         else coalesce(new.raw_user_meta_data->>'role', 'admin') end
  )
  on conflict (id) do nothing;
  return new;
end $$;

-- 3. Logged-in users read only their own organization. Visitors keep the column-limited read.
drop policy if exists orgs_public_read on public.organizations;
drop policy if exists orgs_anon_read on public.organizations;
drop policy if exists orgs_member_read on public.organizations;
create policy orgs_anon_read on public.organizations for select to anon using (true);
create policy orgs_member_read on public.organizations for select to authenticated
  using (id = auth_org_id() or owner_id = auth.uid() or is_super_admin());
