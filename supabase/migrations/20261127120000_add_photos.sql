-- Adds photos to ideas. Run once in Supabase → SQL Editor → New query → paste → Run.

-- The photo shown on each card (uploaded, pasted, a saved copy of the TikTok thumbnail, or a stock photo).
alter table public.ideas
  add column if not exists photo            text,
  add column if not exists photo_credit     text,   -- photographer, for stock photos
  add column if not exists photo_credit_url text;

-- A storage bucket for the photos. Files get random names, and anyone with a photo's link can view it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;
