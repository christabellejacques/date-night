import 'server-only';
import { randomUUID } from 'node:crypto';
import type { CategoryId } from '@/lib/categories';
import { HttpError } from './http';
import { storage } from './db';

export const BUCKET = 'photos';
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // stays under Vercel's 4.5 MB request limit
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export interface Photo {
  photo: string;
  photo_credit: string | null;
  photo_credit_url: string | null;
}

export const stockPhotosConfigured = (): boolean => !!process.env.PEXELS_API_KEY;

/** Saves image bytes to Supabase Storage and returns the public URL. */
export async function savePhoto(bytes: ArrayBuffer, contentType: string): Promise<string> {
  const type = contentType.split(';')[0].trim().toLowerCase();
  if (!ALLOWED.includes(type)) throw new HttpError(400, 'Photos must be JPEG, PNG, WebP or GIF');
  if (bytes.byteLength > MAX_UPLOAD_BYTES) throw new HttpError(413, 'That photo is too big (max 4 MB)');
  if (bytes.byteLength === 0) throw new HttpError(400, 'That photo is empty');
  const path = `${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${EXT[type]}`;
  const bucket = storage().from(BUCKET);
  const { error } = await bucket.upload(path, bytes, { contentType: type, upsert: false });
  if (error) throw new Error(`Photo upload failed: ${error.message}`);
  return bucket.getPublicUrl(path).data.publicUrl;
}

/**
 * Downloads an image from the web and keeps our own copy.
 * Used for TikTok thumbnails, whose links expire after a few days.
 * Returns null if the download fails, so callers can fall back to the original link.
 */
export async function copyRemotePhoto(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8_000), headers: { 'user-agent': 'Mozilla/5.0' } });
    if (!res.ok) return null;
    const type = res.headers.get('content-type') ?? '';
    const bytes = await res.arrayBuffer();
    return await savePhoto(bytes, type);
  } catch (e) {
    console.error('copyRemotePhoto failed:', (e as Error).message);
    return null;
  }
}

const CATEGORY_QUERY: Record<CategoryId, string> = {
  restaurants: 'restaurant dinner table',
  activities: 'couple date night out',
  home: 'cosy night in candles',
  outdoors: 'sunset walk couple',
  travel: 'travel city break',
};

const STOP = new Set([
  'a',
  'an',
  'the',
  'and',
  'or',
  'for',
  'of',
  'in',
  'at',
  'on',
  'to',
  'with',
  'our',
  'your',
  'two',
  'night',
  'date',
  'try',
  'somewhere',
  'new',
]);

/** Search words from an idea's title and place, e.g. "Omakase at Dinings, Marylebone" → "omakase dinings marylebone". */
export function photoQuery(title: string, location = ''): string {
  return `${title} ${location}`
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .slice(0, 6)
    .join(' ');
}

interface PexelsResponse {
  photos?: { src?: { large2x?: string; large?: string }; photographer?: string; url?: string }[];
}

async function searchPexels(query: string): Promise<Photo | null> {
  const key = process.env.PEXELS_API_KEY;
  if (!key || !query) return null;
  const res = await fetch(
    `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=1&orientation=landscape`,
    { headers: { Authorization: key }, signal: AbortSignal.timeout(8_000) },
  );
  if (!res.ok) throw new Error(`Pexels error ${res.status}`);
  const p = ((await res.json()) as PexelsResponse).photos?.[0];
  const src = p?.src?.large2x || p?.src?.large;
  if (!p || !src) return null;
  return { photo: src, photo_credit: p.photographer ?? null, photo_credit_url: p.url ?? null };
}

/** Finds a stock photo for an idea: first by its name and place, then by its category. */
export async function findStockPhoto(idea: {
  title: string;
  location?: string;
  cat: CategoryId;
}): Promise<Photo | null> {
  if (!stockPhotosConfigured()) return null;
  try {
    return (
      (await searchPexels(photoQuery(idea.title, idea.location))) ?? (await searchPexels(CATEGORY_QUERY[idea.cat]))
    );
  } catch (e) {
    console.error('findStockPhoto failed:', (e as Error).message);
    return null;
  }
}
