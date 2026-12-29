-- Applied to production on 2026-12-29.
-- Public pages read donations on the server (service role). Visitors, and logged-in
-- users of other organizations, must not read donor details straight from the API.
drop policy if exists donations_public_read on public.donations;
revoke select on public.donations from anon;
