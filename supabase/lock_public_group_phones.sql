-- Applied to production on 2026-12-29.
-- Ambassador phone numbers: readable only inside the owning organization.
revoke select on public.groups from anon;
grant select (id, campaign_id, org_id, name, slug, goal_amount, raised_amount, manager_name, image_url, description, settings, default_lang, created_at) on public.groups to anon;
drop policy if exists groups_public_read on public.groups;
create policy groups_anon_read on public.groups for select to anon using (true);
create policy groups_org_read on public.groups for select to authenticated using ((org_id = auth_org_id()) or is_super_admin());
