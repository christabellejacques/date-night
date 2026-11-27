-- Creates the ideas table. Run once: Supabase → SQL Editor → paste → Run (or `supabase db push`).

create table if not exists public.ideas (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(title) between 1 and 120),
  cat         text not null default 'activities'
              check (cat in ('restaurants', 'activities', 'home', 'outdoors', 'travel')),
  cost        smallint not null default 2 check (cost between 1 and 3),
  note        text not null default '',
  location    text not null default '',
  url         text,          -- original link (TikTok, website…)
  source      text,          -- 'tiktok' | 'instagram' | 'youtube' | 'web'
  thumb       text,          -- thumbnail image URL
  author      text,          -- e.g. TikTok @handle
  video_id    text,          -- TikTok video id, used for the embedded player
  fav         boolean not null default false,
  done        boolean not null default false,
  done_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists ideas_created_idx on public.ideas (created_at desc);
create index if not exists ideas_video_idx   on public.ideas (video_id);

-- Lock the table down: with RLS on and no policies, only the server
-- (using the service role key) can read or write. The browser never talks to Supabase directly.
alter table public.ideas enable row level security;

