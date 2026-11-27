import 'server-only';
import type { Source } from '@/lib/categories';
import { isTikTok, tiktokId } from '@/lib/text';
import { HttpError } from './http';

export interface LinkMeta {
  url: string;
  source: Source;
  caption: string;
  author: string;
  thumb: string | null;
  videoId: string | null;
}

const UA = 'Mozilla/5.0 (compatible; DateNightBot/1.0)';
const TIMEOUT = 8_000;

/** Refuses links to this machine or private networks, so the server can't be used to probe them. */
export function assertPublicUrl(raw: string): URL {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new HttpError(400, "That doesn't look like a link");
  }
  if (!/^https?:$/.test(u.protocol)) throw new HttpError(400, 'Only http(s) links are supported');
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const privateHost =
    h === 'localhost' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    /^(127|10|0)\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    h === '::1' ||
    /^f[cd][0-9a-f]{2}:/.test(h) ||
    /^fe80:/.test(h) ||
    (!h.includes('.') && !h.includes(':'));
  if (privateHost) throw new HttpError(400, 'That link points somewhere private');
  return u;
}

/** Follows redirects (e.g. vm.tiktok.com short links) and optionally reads the HTML. */
async function resolve(url: string, readBody: boolean): Promise<{ finalUrl: string; html: string }> {
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      headers: { 'user-agent': UA },
      signal: AbortSignal.timeout(TIMEOUT),
    });
    const finalUrl = res.url || url;
    assertPublicUrl(finalUrl);
    const isHtml = (res.headers.get('content-type') ?? '').includes('text/html');
    const html = readBody && isHtml ? (await res.text()).slice(0, 500_000) : '';
    return { finalUrl, html };
  } catch (e) {
    if (e instanceof HttpError) throw e;
    return { finalUrl: url, html: '' };
  }
}

const decode = (s: string) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');

export function metaTag(html: string, prop: string): string {
  // Each <meta> tag, then its attributes, so attribute order and either quote style work.
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const attrs: Record<string, string> = {};
    for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(["'])([\s\S]*?)\2/g)) attrs[m[1].toLowerCase()] = m[3];
    if ((attrs.property ?? attrs.name)?.toLowerCase() === prop.toLowerCase() && attrs.content !== undefined) {
      return decode(attrs.content);
    }
  }
  return '';
}

interface TikTokOEmbed {
  title?: string;
  author_name?: string;
  author_unique_id?: string;
  author_url?: string;
  thumbnail_url?: string;
  html?: string;
}

async function tiktokMeta(url: string): Promise<LinkMeta> {
  const { finalUrl } = await resolve(url, false);
  let o: TikTokOEmbed = {};
  try {
    const res = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(finalUrl)}`, {
      headers: { 'user-agent': UA },
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (res.ok) o = (await res.json()) as TikTokOEmbed;
  } catch {
    // Carry on with whatever we have; Claude/keywords will still make a card.
  }
  return {
    url: finalUrl.split('?')[0],
    source: 'tiktok',
    caption: o.title ?? '',
    author: o.author_unique_id || o.author_url?.split('@')[1] || o.author_name || '',
    thumb: o.thumbnail_url ?? null,
    videoId: tiktokId(finalUrl, o.html ?? ''),
  };
}

async function pageMeta(url: string): Promise<LinkMeta> {
  const { finalUrl, html } = await resolve(url, true);
  const host = new URL(finalUrl).hostname.replace(/^www\./, '');
  const title = metaTag(html, 'og:title') || decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? '');
  const description = metaTag(html, 'og:description') || metaTag(html, 'description');
  const source: Source = /(^|\.)instagram\.com$/.test(host)
    ? 'instagram'
    : /(^|\.)(youtube\.com|youtu\.be)$/.test(host)
      ? 'youtube'
      : 'web';
  return {
    url: finalUrl,
    source,
    caption: [title, description].filter(Boolean).join(' — '),
    author: metaTag(html, 'og:site_name') || host,
    thumb: metaTag(html, 'og:image') || null,
    videoId: null,
  };
}

/** Reads a link's caption, author and thumbnail. TikTok uses its oEmbed API; other sites use Open Graph tags. */
export async function getLinkMeta(url: string): Promise<LinkMeta> {
  assertPublicUrl(url);
  return isTikTok(url) ? tiktokMeta(url) : pageMeta(url);
}
