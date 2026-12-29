-- Applied to production on 2026-12-29.
-- These tables had RLS on and no policy, so the super-admin screens saw nothing and saved nothing.
create policy contact_submissions_super_admin on public.contact_submissions for all to authenticated using (is_super_admin()) with check (is_super_admin());
create policy faq_items_super_admin on public.faq_items for all to authenticated using (is_super_admin()) with check (is_super_admin());
create policy contact_settings_super_admin on public.contact_settings for all to authenticated using (is_super_admin()) with check (is_super_admin());
create policy page_content_super_admin on public.page_content for all to authenticated using (is_super_admin()) with check (is_super_admin());
