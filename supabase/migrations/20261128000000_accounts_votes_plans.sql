-- Accounts, shared lists for couples, "Both say yes" votes, and planned dates.
-- Run once in Supabase → SQL Editor → New query → paste → Run.

-- A shared list of date ideas, for one couple.
create table if not exists public.couples (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'Our Date Nights' check (char_length(name) between 1 and 60),
  invite_code text not null unique,
  created_at  timestamptz not null default now()
);

-- Who belongs to which list. Each person is in one list at a time; a list holds two people.
create table if not exists public.members (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  couple_id    uuid not null references public.couples (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  joined_at    timestamptz not null default now()
);
create index if not exists members_couple_idx on public.members (couple_id);

-- Ideas now belong to a list, remember who added them, and can be planned for a date and time.
-- Ideas created before accounts existed have no list yet; the first list that's created takes them.
alter table public.ideas
  add column if not exists couple_id   uuid references public.couples (id) on delete cascade,
  add column if not exists created_by  uuid references auth.users (id) on delete set null,
  add column if not exists planned_for timestamptz,
  add column if not exists plan_note   text not null default '';
create index if not exists ideas_couple_idx on public.ideas (couple_id, created_at desc);

-- "Both say yes": each person's private yes/no on each idea.
create table if not exists public.votes (
  idea_id    uuid not null references public.ideas (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  yes        boolean not null,
  created_at timestamptz not null default now(),
  primary key (idea_id, user_id)
);

-- Same lock-down as before: row-level security on and no policies, so only the server can read or write.
alter table public.couples enable row level security;
alter table public.members enable row level security;
alter table public.votes   enable row level security;
