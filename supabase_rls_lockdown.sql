-- ═════════════════════════════════════════════════════════════════════════
-- SUPABASE: ROW LEVEL SECURITY LOCKDOWN
-- Run once in Supabase Dashboard → SQL Editor. Safe to re-run.
-- ORDER: run this BEFORE supabase_migration_content_pipelines.sql. This script drops every policy in "public";
-- if you re-run it later, re-run the content pipelines migration afterwards to restore its policies.
--
-- After this:
--   • Content tables (questions, exams, knowledge graph): anyone can READ, nobody can write
--     with the public anon key. Upload/sync scripts must use the service_role key
--     (it bypasses RLS) — keep that key in a local .env, never in NEXT_PUBLIC_* vars.
--   • profiles: anyone can read (leaderboard); a signed-in user can insert/update only
--     their own row.
--   • Every other table in "public": RLS on, no policies = no access via the API.
-- ═════════════════════════════════════════════════════════════════════════

-- 1. Turn RLS on for every table in public, and drop every existing policy
--    (the old ones let anon insert/update/delete everything).
DO $$
DECLARE t record; p record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
    FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t.tablename LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, t.tablename);
    END LOOP;
  END LOOP;
END $$;

-- 2. Read-only access to content tables (only those that exist).
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'upsc_questions','questions','exams','csat_pyq','csat_passages','kea_questions',
    'psi_pyq','pc_pyq','kas_questions','epfo_pyq','capf_pyq',
    'knowledge_nodes','knowledge_graph_meta'
  ] LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('CREATE POLICY "public read" ON public.%I FOR SELECT TO anon, authenticated USING (true)', tbl);
    END IF;
  END LOOP;
END $$;

-- 3. profiles: public read for the leaderboard, owner-only writes.
DO $$
BEGIN
  IF to_regclass('public.profiles') IS NOT NULL THEN
    CREATE POLICY "public read" ON public.profiles
      FOR SELECT TO anon, authenticated USING (true);
    CREATE POLICY "own row insert" ON public.profiles
      FOR INSERT TO authenticated WITH CHECK (id::text = auth.uid()::text);
    CREATE POLICY "own row update" ON public.profiles
      FOR UPDATE TO authenticated
      USING (id::text = auth.uid()::text) WITH CHECK (id::text = auth.uid()::text);
  END IF;
END $$;

-- 4. Check the result: every public table should show rls_on = true.
SELECT c.relname AS table_name, c.relrowsecurity AS rls_on,
       coalesce(string_agg(p.policyname || ' (' || p.cmd || ')', ', '), '— no access —') AS policies
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
LEFT JOIN pg_policies p ON p.schemaname = 'public' AND p.tablename = c.relname
WHERE c.relkind = 'r'
GROUP BY c.relname, c.relrowsecurity
ORDER BY c.relname;

-- 5. profiles is publicly readable (leaderboard). Check it holds nothing private
--    (e.g. email, phone). If it does, tell Claude — switch the leaderboard to a view instead.
SELECT column_name FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'profiles' ORDER BY ordinal_position;
