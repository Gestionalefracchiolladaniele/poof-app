-- ============================================================
-- POOF — rebrand migration (FASE 4)
-- ============================================================
-- Wellness companion for smoking-craving moments.
-- Run manually (Supabase SQL editor). Do NOT auto-execute.
--
-- This file is written to be idempotent and to work BOTH on a
-- fresh database and on an existing Noit database:
--   • Fresh DB  → CREATE TABLE IF NOT EXISTS sections build everything.
--   • Noit DB   → the ALTER/ rename block at the bottom migrates the
--                 old `sessions` columns (food/mood_*) to the Poof
--                 schema (cigarette_type/trigger/intensity_*).
-- ============================================================

-- ── USERS ──────────────────────────────────────────────────
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text,
  avatar_url text,
  bio text,
  role text not null default 'user',
  role_completed boolean not null default false,
  subscription_status text not null default 'free',  -- free | plus | pro
  premium_expires_at timestamptz,
  notifications_enabled boolean not null default false,
  check_in_time text,
  push_token text,
  reminder_presets jsonb default '{"morning":"09:00","afternoon":"14:00","evening":"21:00"}'::jsonb,
  birth_year int,
  craving_time text,                 -- morning | afternoon | evening
  topics text[],
  disclaimer_accepted boolean default false,
  created_at timestamptz not null default now()
);

-- ── SESSIONS ───────────────────────────────────────────────
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  cigarette_type text not null,
  trigger text,
  mode text not null,                -- chat | breathe
  duration int not null default 0,   -- seconds
  intensity_before int check (intensity_before between 1 and 5),
  intensity_after int check (intensity_after between 1 and 5),
  recap_text text,
  messages jsonb not null default '[]'::jsonb,
  context jsonb,
  created_at timestamptz not null default now()
);

-- ── DAILY MOODS (generic, independent from craving) ────────
create table if not exists public.daily_moods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  date date not null,
  mood int check (mood between 1 and 5),
  created_at timestamptz not null default now(),
  unique (user_id, date)
);

-- ── NOTIFICATIONS ──────────────────────────────────────────
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  type text not null,                -- session_reminder | daily_check_in | streak_milestone
  title text not null,
  message text not null,
  read boolean not null default false,
  data jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================
-- LEGACY MIGRATION — runs BEFORE indexes so the renamed columns
-- (intensity_*, cigarette_type, trigger) exist when the indexes
-- reference them. Only relevant on an existing Noit DB; every
-- statement is guarded, so it is a no-op on a fresh DB.
-- ============================================================
do $$
begin
  -- food → cigarette_type
  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='sessions' and column_name='food') then
    alter table public.sessions rename column food to cigarette_type;
  end if;

  -- mood_before → intensity_before
  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='sessions' and column_name='mood_before') then
    alter table public.sessions rename column mood_before to intensity_before;
  end if;

  -- mood_after → intensity_after
  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='sessions' and column_name='mood_after') then
    alter table public.sessions rename column mood_after to intensity_after;
  end if;

  -- new trigger column
  if not exists (select 1 from information_schema.columns
                 where table_schema='public' and table_name='sessions' and column_name='trigger') then
    alter table public.sessions add column trigger text;
  end if;

  -- old feed/breathe mode → chat/breathe
  update public.sessions set mode = 'chat' where mode = 'feed';
end $$;

-- ── INDEXES ────────────────────────────────────────────────
create index if not exists sessions_user_created
  on public.sessions (user_id, created_at desc);
create index if not exists sessions_user_mode_created
  on public.sessions (user_id, mode, created_at desc);
create index if not exists sessions_user_intensity_after
  on public.sessions (user_id, intensity_after);
create index if not exists daily_moods_user_date
  on public.daily_moods (user_id, date desc);
create index if not exists notifications_user_created
  on public.notifications (user_id, created_at desc);

-- ── RLS ────────────────────────────────────────────────────
alter table public.users enable row level security;
alter table public.sessions enable row level security;
alter table public.daily_moods enable row level security;
alter table public.notifications enable row level security;

-- users
drop policy if exists "users self select" on public.users;
create policy "users self select" on public.users
  for select using (auth.uid() = id);
drop policy if exists "users self update" on public.users;
create policy "users self update" on public.users
  for update using (auth.uid() = id);
drop policy if exists "users self delete" on public.users;
create policy "users self delete" on public.users
  for delete using (auth.uid() = id);

-- sessions
drop policy if exists "sessions self all" on public.sessions;
create policy "sessions self all" on public.sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- daily_moods
drop policy if exists "daily_moods self all" on public.daily_moods;
create policy "daily_moods self all" on public.daily_moods
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- notifications
drop policy if exists "notifications self all" on public.notifications;
create policy "notifications self all" on public.notifications
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ── AUTO-CREATE USER ROW ON SIGNUP ─────────────────────────
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.users (id, email, name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── ACCOUNT DELETION (self-service) — placeholder ──────────
-- Deleting the public.users row cascades sessions/daily_moods/notifications.
-- Removing the auth.users row requires service_role; ship as Edge Function:
--
-- create or replace function public.delete_own_auth_user()
-- returns void language sql security definer as $$
--   delete from auth.users where id = auth.uid();
-- $$;
