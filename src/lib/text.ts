// Pure text helpers shared by the server and the browser.
import type { CategoryId } from './categories';

/** Finds the first http(s) link in a blob of text, e.g. TikTok's "Check out this video! https://vm.tiktok.com/…". */
export function extractUrl(text: string | null | undefined): string | null {
  const m = String(text ?? '').match(/https?:\/\/[^\s"'<>]+/i);
  return m ? m[0].replace(/[),.!?]+$/, '') : null;
}

export function isTikTok(url: string): boolean {
  try {
    return /(^|\.)tiktok\.com$/i.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

/** Video id from a full TikTok URL, or from the oEmbed HTML. */
export function tiktokId(url: string, html = ''): string | null {
  const m = url.match(/\/(?:video|photo)\/(\d{5,30})/) ?? html.match(/data-video-id="(\d{5,30})"/);
  return m ? m[1] : null;
}

/** Pulls the first JSON object or array out of a model reply (which may include prose or code fences). */
export function parseJSON(text: string | null | undefined): unknown {
  if (!text) return null;
  const m = text.match(/[[{][\s\S]*[\]}]/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

/** Turns a caption like "Best ramen in Soho 🍜 #foodie" into "Best ramen in Soho". */
export function titleFromCaption(caption: string | null | undefined, author?: string | null): string {
  const t = String(caption ?? '')
    .replace(/#[\p{L}\p{N}_]+/gu, '')
    .replace(/@[\w.]+/g, '')
    .replace(/[\p{Extended_Pictographic}️‍]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (t) return t.length > 60 ? t.slice(0, 57).replace(/\s+\S*$/, '') + '…' : t;
  return author ? `Saved TikTok from @${author}` : 'Saved idea';
}

const KEYWORDS: Record<CategoryId, string[]> = {
  travel: [
    'travel',
    'holiday',
    'trip',
    'flight',
    'hotel',
    'airbnb',
    'abroad',
    'island',
    'city break',
    'weekend away',
    'getaway',
    'itinerary',
    'resort',
    'cabin',
    'glamping',
    'road trip',
    'staycation',
    'europe',
    'paris',
    'rome',
    'amsterdam',
    'lisbon',
    'barcelona',
    'cotswolds',
    'lake district',
    'scotland',
    'wales',
    'cornwall',
  ],
  restaurants: [
    'restaurant',
    'food',
    'eat',
    'dinner',
    'brunch',
    'lunch',
    'cafe',
    'pizza',
    'sushi',
    'ramen',
    'burger',
    'cocktail',
    'menu',
    'foodie',
    'steak',
    'tapas',
    'bakery',
    'dessert',
    'wine bar',
    'pub',
    'omakase',
    'bottomless',
  ],
  outdoors: [
    'hike',
    'hiking',
    'walk',
    'park',
    'picnic',
    'sunset',
    'camping',
    'beach',
    'lake',
    'garden',
    'trail',
    'kayak',
    'paddle',
    'nature',
    'forest',
    'waterfall',
    'stargazing',
  ],
  home: [
    'at home',
    'recipe',
    'cook',
    'diy',
    'movie night',
    'film night',
    'game night',
    'baking',
    'craft',
    'cosy',
    'cozy',
    'stay in',
    'night in',
    'homemade',
  ],
  activities: [
    'class',
    'workshop',
    'museum',
    'gallery',
    'comedy',
    'bowling',
    'escape room',
    'theatre',
    'concert',
    'gig',
    'cinema',
    'karaoke',
    'axe',
    'pottery',
    'spa',
    'exhibition',
    'market',
    'experience',
  ],
};

/** Keyword fallback used when Claude isn't configured or fails. */
export function guessCategory(text: string | null | undefined): CategoryId {
  const t = ` ${String(text ?? '').toLowerCase()} `;
  let best: CategoryId = 'activities';
  let score = 0;
  for (const [cat, words] of Object.entries(KEYWORDS) as [CategoryId, string[]][]) {
    const s = words.reduce((n, w) => n + (t.includes(w) ? 1 : 0), 0);
    if (s > score) {
      best = cat;
      score = s;
    }
  }
  return best;
}
