import 'server-only';
import { randomBytes } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { z } from 'zod';
import { supabaseUrl } from '@/lib/supabase/config';
import type { Idea } from '@/lib/types';
import type { IdeaCreate, IdeaPatch } from '@/lib/validation';
import { ConfigError, HttpError } from './http';

// The browser never reads the database directly: all access goes through these functions,
// using the secret key, and every table has row-level security with no public policies.
// Every idea query is limited to one couple's list.

let client: SupabaseClient | null = null;

function db(): SupabaseClient {
  if (!client) {
    const url = supabaseUrl();
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new ConfigError('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set on the server');
    client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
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

type Res<T> = { data: T | null; error: { message: string; code?: string } | null };
function check<T>(res: Res<T>, notFound = 'That idea no longer exists'): T {
  if (res.error) {
    if (res.error.code === 'PGRST116') throw new HttpError(404, notFound);
    if (res.error.code === '23505') throw new HttpError(409, 'That already exists');
    throw new Error(`Database error: ${res.error.message}`);
  }
  return res.data as T;
}

// ---------------------------------------------------------------- couples & members

export interface Couple {
  id: string;
  name: string;
  invite_code: string;
  created_at: string;
}
export interface Member {
  user_id: string;
  couple_id: string;
  display_name: string;
  joined_at: string;
}

export const MAX_MEMBERS = 2;

/** 8 easy-to-read characters (no 0/O or 1/I). */
export function newInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(randomBytes(8), (b) => alphabet[b % alphabet.length]).join('');
}

export async function getMember(userId: string): Promise<Member | null> {
  const rows: Member[] = check(await db().from('members').select('*').eq('user_id', userId).limit(1));
  return rows[0] ?? null;
}

export async function getCouple(coupleId: string): Promise<Couple> {
  return check(await db().from('couples').select('*').eq('id', coupleId).single(), 'That list no longer exists');
}

export async function getCoupleByCode(code: string): Promise<Couple | null> {
  const rows: Couple[] = check(await db().from('couples').select('*').eq('invite_code', code).limit(1));
  return rows[0] ?? null;
}

export async function listMembers(coupleId: string): Promise<Member[]> {
  return check(
    await db().from('members').select('*').eq('couple_id', coupleId).order('joined_at', { ascending: true }),
  );
}

/**
 * Starts a new shared list. The very first list also takes any ideas from before accounts existed,
 * so nothing saved earlier is lost.
 */
export async function createCouple(userId: string, displayName: string, name: string): Promise<Couple> {
  const couple: Couple = check(
    await db().from('couples').insert({ name, invite_code: newInviteCode() }).select().single(),
  );
  check(await db().from('members').insert({ user_id: userId, couple_id: couple.id, display_name: displayName }));
  check(await db().from('ideas').update({ couple_id: couple.id }).is('couple_id', null));
  return couple;
}

export async function joinCouple(userId: string, displayName: string, couple: Couple): Promise<void> {
  const members = await listMembers(couple.id);
  if (members.some((m) => m.user_id === userId)) return;
  if (members.length >= MAX_MEMBERS) throw new HttpError(409, 'This list already has two people in it');
  check(await db().from('members').insert({ user_id: userId, couple_id: couple.id, display_name: displayName }));
}

export async function updateMemberName(userId: string, displayName: string): Promise<void> {
  check(await db().from('members').update({ display_name: displayName }).eq('user_id', userId));
}

export async function newCoupleInviteCode(coupleId: string): Promise<string> {
  const code = newInviteCode();
  check(await db().from('couples').update({ invite_code: code }).eq('id', coupleId));
  return code;
}

// ---------------------------------------------------------------- ideas

export async function listIdeas(coupleId: string): Promise<Idea[]> {
  return check(
    await db()
      .from('ideas')
      .select('*')
      .eq('couple_id', coupleId)
      .order('created_at', { ascending: false })
      .limit(2000),
  );
}

export async function getIdea(coupleId: string, id: string): Promise<Idea> {
  return check(await db().from('ideas').select('*').eq('couple_id', coupleId).eq('id', id).single());
}

export async function createIdea(coupleId: string, userId: string, row: z.output<typeof IdeaCreate>): Promise<Idea> {
  return check(
    await db()
      .from('ideas')
      .insert({ ...row, couple_id: coupleId, created_by: userId })
      .select()
      .single(),
  );
}

export async function updateIdea(coupleId: string, id: string, changes: z.output<typeof IdeaPatch>): Promise<Idea> {
  return check(await db().from('ideas').update(changes).eq('couple_id', coupleId).eq('id', id).select().single());
}

export async function setIdeaPhoto(
  coupleId: string,
  id: string,
  photo: { photo: string | null; photo_credit: string | null; photo_credit_url: string | null },
): Promise<Idea> {
  return check(await db().from('ideas').update(photo).eq('couple_id', coupleId).eq('id', id).select().single());
}

export async function deleteIdea(coupleId: string, id: string): Promise<void> {
  check(await db().from('ideas').delete().eq('couple_id', coupleId).eq('id', id));
}

/** An existing idea in this list for the same TikTok video or URL, if any. */
export async function findDuplicate(coupleId: string, videoId: string | null, url: string): Promise<Idea | null> {
  const q = db().from('ideas').select('*').eq('couple_id', coupleId).limit(1);
  const rows: Idea[] = check(await (videoId ? q.eq('video_id', videoId) : q.eq('url', url)));
  return rows[0] ?? null;
}

// ---------------------------------------------------------------- votes ("Both say yes")

interface Vote {
  idea_id: string;
  user_id: string;
  yes: boolean;
}

async function ideaIds(coupleId: string): Promise<string[]> {
  const rows: { id: string }[] = check(await db().from('ideas').select('id').eq('couple_id', coupleId).limit(2000));
  return rows.map((r) => r.id);
}

export interface VoteSummary {
  /** Your own votes: idea id → yes/no. */
  mine: Record<string, boolean>;
  /** Ideas you have both said yes to. */
  matches: string[];
  /** How many ideas your partner has voted on (never which way, unless it's a match). */
  partnerVoted: number;
}

export async function voteSummary(coupleId: string, userId: string): Promise<VoteSummary> {
  const ids = await ideaIds(coupleId);
  const votes: Vote[] = ids.length
    ? check(await db().from('votes').select('idea_id,user_id,yes').in('idea_id', ids))
    : [];
  const mine: Record<string, boolean> = {};
  const partnerYes = new Set<string>();
  let partnerVoted = 0;
  for (const v of votes) {
    if (v.user_id === userId) {
      mine[v.idea_id] = v.yes;
    } else {
      partnerVoted++;
      if (v.yes) partnerYes.add(v.idea_id);
    }
  }
  const matches = Object.keys(mine).filter((id) => mine[id] && partnerYes.has(id));
  return { mine, matches, partnerVoted };
}

/** Records your vote. Returns true when it makes a match (you both said yes). */
export async function castVote(coupleId: string, userId: string, ideaId: string, yes: boolean): Promise<boolean> {
  await getIdea(coupleId, ideaId); // 404 unless the idea is in this list
  check(
    await db()
      .from('votes')
      .upsert(
        { idea_id: ideaId, user_id: userId, yes, created_at: new Date().toISOString() },
        { onConflict: 'idea_id,user_id' },
      ),
  );
  if (!yes) return false;
  const others: Vote[] = check(
    await db().from('votes').select('idea_id,user_id,yes').eq('idea_id', ideaId).eq('yes', true).neq('user_id', userId),
  );
  return others.length > 0;
}

export async function clearMyVotes(coupleId: string, userId: string): Promise<void> {
  const ids = await ideaIds(coupleId);
  if (!ids.length) return;
  check(await db().from('votes').delete().eq('user_id', userId).in('idea_id', ids));
}
