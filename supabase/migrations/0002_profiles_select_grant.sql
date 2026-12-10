-- Newer Supabase projects don't grant table access to signed-in users by default.
-- Signed-in users may read profiles; row-level security still limits each user to their
-- own row (admins see all). Writes stay limited to full_name and phone (see 0001).
grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
