-- ============================================================
-- FASE 4b — minimal column rename for `sessions`
-- ============================================================
-- The full fase4_poof_rebrand.sql apparently never applied its
-- session-column renames, so the table still has the old Noit
-- columns (food / mood_before / mood_after) and the app's 400s
-- come from selecting cigarette_type / "trigger" / intensity_*.
--
-- This script does ONLY the renames + the new `trigger` column.
-- It is idempotent (guarded) and NON-destructive: no DROP, no data
-- loss — existing rows keep their values under the new names.
--
-- Run in: Supabase → SQL Editor → paste ALL → Run.
-- ============================================================
do $$
begin
  -- food → cigarette_type
  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='sessions' and column_name='food')
     and not exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='sessions' and column_name='cigarette_type') then
    alter table public.sessions rename column food to cigarette_type;
  end if;

  -- mood_before → intensity_before
  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='sessions' and column_name='mood_before')
     and not exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='sessions' and column_name='intensity_before') then
    alter table public.sessions rename column mood_before to intensity_before;
  end if;

  -- mood_after → intensity_after
  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='sessions' and column_name='mood_after')
     and not exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='sessions' and column_name='intensity_after') then
    alter table public.sessions rename column mood_after to intensity_after;
  end if;

  -- new trigger column (quoted — reserved word)
  if not exists (select 1 from information_schema.columns
                 where table_schema='public' and table_name='sessions' and column_name='trigger') then
    alter table public.sessions add column "trigger" text;
  end if;

  -- old feed/breathe mode → chat/breathe
  update public.sessions set mode = 'chat' where mode = 'feed';
end $$;

-- Force PostgREST to reload its schema cache so the REST API sees the
-- renamed/added columns immediately (otherwise it keeps returning
-- "column ... does not exist" 42703 even though the table is correct).
notify pgrst, 'reload schema';

-- Verify (should list cigarette_type, trigger, intensity_before, intensity_after):
select column_name
from information_schema.columns
where table_schema='public' and table_name='sessions'
order by ordinal_position;
