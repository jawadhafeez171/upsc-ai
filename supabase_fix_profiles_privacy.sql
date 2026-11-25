-- ═════════════════════════════════════════════════════════════════════════
-- SUPABASE: STOP PUBLIC ACCESS TO USER EMAILS IN profiles
-- Run in Supabase Dashboard → SQL Editor. Safe to re-run.
--
-- Found 2026-11-25: profiles (which holds users' email addresses) was readable by anyone with the public anon key,
-- because the leaderboard needed to read it. After this:
--   • a signed-in user can read, insert and update only their own profiles row
--   • the leaderboard reads public.leaderboard, which exposes only id, name, xp and level_name
-- Pair with the code change in src/app/leaderboard/page.tsx (reads 'leaderboard' instead of 'profiles').
-- If you re-run supabase_rls_lockdown.sql, re-run this file afterwards.
-- ═════════════════════════════════════════════════════════════════════════

drop policy if exists "public read" on public.profiles;
drop policy if exists "own row read" on public.profiles;
create policy "own row read" on public.profiles
  for select to authenticated using (id::text = auth.uid()::text);
-- "own row insert" and "own row update" from the lockdown script stay as they are.

-- Leaderboard: only non-private columns. The view runs with its owner's rights, so it can read every row of
-- profiles while visitors still cannot read profiles itself.
create or replace view public.leaderboard as
  select id, name, xp, level_name from public.profiles;
revoke all on public.leaderboard from public;
grant select on public.leaderboard to anon, authenticated;

-- Check: policies on profiles
select policyname, cmd, roles from pg_policies where schemaname = 'public' and tablename = 'profiles';
