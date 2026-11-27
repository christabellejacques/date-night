import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Idea } from '@/lib/types';
import type { IdeaCreate, IdeaPatch } from '@/lib/validation';
import type { z } from 'zod';
import { ConfigError, HttpError } from './http';

// The browser never talks to Supabase directly: all access goes through these functions,
// using the service role key, and the table has row-level security with no public policies.

let client: SupabaseClient | null = null;

function db(): SupabaseClient {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new ConfigError('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set on the server');
    client = createClient(url, key, { auth: { persistSession: false } });
  }
  return client;
}

/** Supabase Storage, for photos. */
export function storage() {
  return db().storage;
}

/** For tests: forget the cached client so new env vars are picked up. */
export function resetDbClient() {
  client = null;
}

function check<T>(res: { data: T | null; error: { message: string; code?: string } | null }): T {
  if (res.error) {
    if (res.error.code === 'PGRST116') throw new HttpError(404, 'That idea no longer exists');
    throw new Error(`Database error: ${res.error.message}`);
  }
  return res.data as T;
}

export async function listIdeas(): Promise<Idea[]> {
  return check(await db().from('ideas').select('*').order('created_at', { ascending: false }).limit(2000));
}

export async function getIdea(id: string): Promise<Idea> {
  return check(await db().from('ideas').select('*').eq('id', id).single());
}

export async function createIdea(row: z.output<typeof IdeaCreate>): Promise<Idea> {
  return check(await db().from('ideas').insert(row).select().single());
}

export async function updateIdea(id: string, changes: z.output<typeof IdeaPatch>): Promise<Idea> {
  return check(await db().from('ideas').update(changes).eq('id', id).select().single());
}

export async function setIdeaPhoto(
  id: string,
  photo: { photo: string | null; photo_credit: string | null; photo_credit_url: string | null },
): Promise<Idea> {
  return check(await db().from('ideas').update(photo).eq('id', id).select().single());
}

export async function deleteIdea(id: string): Promise<void> {
  check(await db().from('ideas').delete().eq('id', id));
}

/** An existing idea for the same TikTok video or URL, if any. */
export async function findDuplicate(videoId: string | null, url: string): Promise<Idea | null> {
  const q = db().from('ideas').select('*').limit(1);
  const rows: Idea[] = check(await (videoId ? q.eq('video_id', videoId) : q.eq('url', url)));
  return rows[0] ?? null;
}
