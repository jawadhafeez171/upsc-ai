-- ═════════════════════════════════════════════════════════════════════════
-- SUPABASE: CONTENT PIPELINES (current affairs, live knowledge base, review queue)
-- Run in Supabase Dashboard → SQL Editor AFTER supabase_rls_lockdown.sql
-- (the lockdown drops every policy in "public", so running it later would remove these).
-- Safe to re-run: tables use IF NOT EXISTS and policies are recreated.
--
-- Who can do what:
--   • The pipeline writes with the service_role key (bypasses RLS).
--   • Everyone can read PUBLISHED / APPROVED rows only.
--   • Admins (listed in public.admins) can read everything and approve changes through approve_change().
--   • Add yourself as admin once:  insert into public.admins (user_id) values ('<your auth.users id>');
-- ═════════════════════════════════════════════════════════════════════════

-- 1. Admins and the check used by every policy ----------------------------------------------------------------
create table if not exists public.admins (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- 2. Current affairs -------------------------------------------------------------------------------------------
create table if not exists public.ca_stories (
  story_id        text primary key,                 -- e.g. 2026-11-25-1a2b3c4d
  story_date      date not null,
  title           text not null,
  summary         text not null default '',
  official        boolean not null default false,   -- has a government source
  china_sensitive boolean not null default false,
  follow_up_of    text references public.ca_stories (story_id),
  sources         jsonb not null default '[]',      -- [{source, name, title, link, published, official}]
  triage          jsonb,                            -- {keep, subject, relevance, reason}
  status          text not null default 'new'
                  check (status in ('new', 'dropped', 'queued', 'written', 'published', 'rejected')),
  created_at      timestamptz not null default now()
);
create index if not exists ca_stories_date on public.ca_stories (story_date desc);

-- One row per story per language. English is written first; hi / kn rows are translations of it.
-- Languages follow the exam: central exams en + hi, Karnataka exams en + kn (kg/exams.yaml `bodies`).
create table if not exists public.ca_items (
  story_id     text not null references public.ca_stories (story_id) on delete cascade,
  lang         text not null default 'en' check (lang in ('en', 'hi', 'kn')),
  translated_from timestamptz,                       -- hi/kn: updated_at of the English row it was translated from
  writeup      jsonb not null,                       -- pipelines/schemas/writeup.schema.json
  model        text not null,
  cost_usd     numeric(10, 5),
  checks       jsonb,                                -- {ok, errors, warnings}
  status       text not null default 'draft' check (status in ('draft', 'published', 'rejected')),
  published_at timestamptz,
  updated_at   timestamptz not null default now(),
  primary key (story_id, lang)
);

-- graph links are the same in every language, so they hang off the story
create table if not exists public.ca_item_nodes (
  story_id   text not null references public.ca_stories (story_id) on delete cascade,
  node_id    text not null,                          -- frozen knowledge graph ID
  is_primary boolean not null default false,
  primary key (story_id, node_id)
);
create index if not exists ca_item_nodes_node on public.ca_item_nodes (node_id);

create table if not exists public.ca_mcqs (
  id          uuid primary key default gen_random_uuid(),
  story_id    text not null,
  lang        text not null default 'en' check (lang in ('en', 'hi', 'kn')),
  stem        text not null,
  options     jsonb not null,
  answer      smallint not null check (answer between 0 and 3),
  explanation text not null default '',
  status      text not null default 'draft' check (status in ('draft', 'published', 'rejected')),
  created_at  timestamptz not null default now(),
  foreign key (story_id, lang) references public.ca_items (story_id, lang) on delete cascade
);
create index if not exists ca_mcqs_story on public.ca_mcqs (story_id);

-- 3. Live knowledge base ---------------------------------------------------------------------------------------
create table if not exists public.kb_pages (
  node_id     text not null,
  lang        text not null default 'en' check (lang in ('en', 'hi', 'kn')),
  translated_from timestamptz,                      -- hi/kn: updated_at of the English page it was translated from
  notes_md    text not null default '',
  status      text not null default 'draft' check (status in ('draft', 'approved')),
  version     integer not null default 1,
  updated_at  timestamptz not null default now(),
  approved_by uuid,
  primary key (node_id, lang)
);

create table if not exists public.kb_facts (
  id         uuid primary key default gen_random_uuid(),
  node_id    text not null,
  fact       text not null,                          -- e.g. "Repo rate"
  value      text not null,
  as_of      date,
  source_url text,
  status     text not null default 'draft' check (status in ('draft', 'approved', 'retired')),
  updated_at timestamptz not null default now(),
  unique (node_id, fact)
);

create table if not exists public.kb_fact_history (
  id          bigserial primary key,
  fact_id     uuid not null references public.kb_facts (id) on delete cascade,
  value       text not null,
  as_of       date,
  source_url  text,
  replaced_at timestamptz not null default now()
);

-- 4. Review queue ----------------------------------------------------------------------------------------------
create table if not exists public.kb_changes (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('note', 'fact', 'item')),
  target     text not null,                          -- node_id for note/fact, story_id for item
  payload    jsonb not null default '{}',            -- fact: {fact, new, as_of, source_url, quote}; note: {notes_md, lang};
                                                     -- item: {lang} (optional: decide one language only)
  story_id   text references public.ca_stories (story_id) on delete set null,
  status     text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid
);
create index if not exists kb_changes_pending on public.kb_changes (status, created_at);

-- 4b. Upgrade: add languages to tables created by the first version of this file (no-op on a fresh install) ------
do $$
begin
  if (select array_length(conkey, 1) from pg_constraint where conname = 'ca_items_pkey') = 1 then
    alter table public.ca_mcqs       drop constraint if exists ca_mcqs_story_id_fkey;
    alter table public.ca_item_nodes drop constraint if exists ca_item_nodes_story_id_fkey;
    alter table public.ca_items add column if not exists lang text not null default 'en'
      check (lang in ('en', 'hi', 'kn'));
    alter table public.ca_items add column if not exists translated_from timestamptz;
    alter table public.ca_items drop constraint ca_items_pkey;
    alter table public.ca_items add primary key (story_id, lang);
    alter table public.ca_item_nodes add constraint ca_item_nodes_story_id_fkey
      foreign key (story_id) references public.ca_stories (story_id) on delete cascade;
    alter table public.ca_mcqs add column if not exists lang text not null default 'en'
      check (lang in ('en', 'hi', 'kn'));
    alter table public.ca_mcqs add constraint ca_mcqs_story_id_lang_fkey
      foreign key (story_id, lang) references public.ca_items (story_id, lang) on delete cascade;
  end if;
  if (select array_length(conkey, 1) from pg_constraint where conname = 'kb_pages_pkey') = 1 then
    alter table public.kb_pages add column if not exists lang text not null default 'en'
      check (lang in ('en', 'hi', 'kn'));
    alter table public.kb_pages add column if not exists translated_from timestamptz;
    alter table public.kb_pages drop constraint kb_pages_pkey;
    alter table public.kb_pages add primary key (node_id, lang);
  end if;
end $$;

-- 5. Row level security ----------------------------------------------------------------------------------------
alter table public.admins          enable row level security;
alter table public.ca_stories      enable row level security;
alter table public.ca_items        enable row level security;
alter table public.ca_item_nodes   enable row level security;
alter table public.ca_mcqs         enable row level security;
alter table public.kb_pages        enable row level security;
alter table public.kb_facts        enable row level security;
alter table public.kb_fact_history enable row level security;
alter table public.kb_changes      enable row level security;

do $$
declare t text; p record;
begin
  foreach t in array array['admins','ca_stories','ca_items','ca_item_nodes','ca_mcqs',
                           'kb_pages','kb_facts','kb_fact_history','kb_changes'] loop
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
    -- admins can read and edit everything (deletes stay with the service role)
    execute format('create policy "admin read" on public.%I for select to authenticated using (public.is_admin())', t);
    if t <> all (array['admins', 'kb_changes']) then   -- queue decisions go through approve_change() only
      execute format('create policy "admin update" on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    end if;
  end loop;
end $$;

-- public reads: published / approved rows only
create policy "public read published" on public.ca_items
  for select to anon, authenticated using (status = 'published');
create policy "public read published" on public.ca_item_nodes
  for select to anon, authenticated
  using (exists (select 1 from public.ca_items i where i.story_id = ca_item_nodes.story_id and i.status = 'published'));
create policy "public read published" on public.ca_mcqs
  for select to anon, authenticated using (status = 'published');
create policy "public read approved" on public.kb_pages
  for select to anon, authenticated using (status = 'approved');
create policy "public read approved" on public.kb_facts
  for select to anon, authenticated using (status = 'approved');
create policy "public read approved" on public.kb_fact_history
  for select to anon, authenticated
  using (exists (select 1 from public.kb_facts f where f.id = kb_fact_history.fact_id and f.status = 'approved'));
-- ca_stories, kb_changes and admins have no public policy: not readable by visitors.

-- 6. Approving a change (the only way the review queue changes live content) ------------------------------------
create or replace function public.approve_change(change_id uuid, approve boolean default true)
returns void language plpgsql security definer set search_path = public as $$
declare c public.kb_changes; f public.kb_facts;
begin
  if not public.is_admin() then
    raise exception 'not allowed';
  end if;
  select * into c from public.kb_changes where id = change_id and status = 'pending' for update;
  if not found then
    raise exception 'change % not found or already decided', change_id;
  end if;

  if approve then
    if c.kind = 'fact' then
      select * into f from public.kb_facts where node_id = c.target and fact = c.payload->>'fact' for update;
      if found then
        insert into public.kb_fact_history (fact_id, value, as_of, source_url)
          values (f.id, f.value, f.as_of, f.source_url);
        update public.kb_facts
           set value = c.payload->>'new', as_of = nullif(c.payload->>'as_of', '')::date,
               source_url = c.payload->>'source_url', status = 'approved', updated_at = now()
         where id = f.id;
      else
        insert into public.kb_facts (node_id, fact, value, as_of, source_url, status)
          values (c.target, c.payload->>'fact', c.payload->>'new',
                  nullif(c.payload->>'as_of', '')::date, c.payload->>'source_url', 'approved');
      end if;
    elsif c.kind = 'note' then
      insert into public.kb_pages (node_id, lang, notes_md, status, approved_by)
        values (c.target, coalesce(c.payload->>'lang', 'en'), c.payload->>'notes_md', 'approved', auth.uid())
      on conflict (node_id, lang) do update
        set notes_md = excluded.notes_md, status = 'approved', version = kb_pages.version + 1,
            updated_at = now(), approved_by = auth.uid();
    elsif c.kind = 'item' then
      -- payload.lang limits the decision to one language; without it every language of the story is decided
      update public.ca_items set status = 'published', published_at = now(), updated_at = now()
       where story_id = c.target and (c.payload->>'lang' is null or lang = c.payload->>'lang');
      update public.ca_mcqs set status = 'published'
       where story_id = c.target and status = 'draft' and (c.payload->>'lang' is null or lang = c.payload->>'lang');
      update public.ca_stories set status = 'published' where story_id = c.target;
    end if;
  elsif c.kind = 'item' then
    update public.ca_items set status = 'rejected', updated_at = now()
     where story_id = c.target and (c.payload->>'lang' is null or lang = c.payload->>'lang');
    if c.payload->>'lang' is null then
      update public.ca_stories set status = 'rejected' where story_id = c.target;
    end if;
  end if;

  update public.kb_changes
     set status = case when approve then 'approved' else 'rejected' end, decided_at = now(), decided_by = auth.uid()
   where id = change_id;
end $$;
revoke all on function public.approve_change(uuid, boolean) from public;
grant execute on function public.approve_change(uuid, boolean) to authenticated;

-- 7. Check ------------------------------------------------------------------------------------------------------
select c.relname as table_name, c.relrowsecurity as rls_on,
       coalesce(string_agg(p.policyname || ' (' || p.cmd || ')', ', '), '— no access —') as policies
from pg_class c
join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
left join pg_policies p on p.schemaname = 'public' and p.tablename = c.relname
where c.relkind = 'r' and (c.relname like 'ca\_%' or c.relname like 'kb\_%' or c.relname = 'admins')
group by c.relname, c.relrowsecurity
order by c.relname;
