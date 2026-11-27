import type { CategoryId, Source } from './categories';

/** A row of the `ideas` table, as returned by the API. */
export interface Idea {
  id: string;
  title: string;
  cat: CategoryId;
  cost: 1 | 2 | 3;
  note: string;
  location: string;
  url: string | null;
  source: Source | null;
  thumb: string | null;
  author: string | null;
  video_id: string | null;
  fav: boolean;
  done: boolean;
  done_at: string | null;
  created_at: string;
  /** The photo shown on the card. Falls back to `thumb` when empty. */
  photo: string | null;
  photo_credit: string | null;
  photo_credit_url: string | null;
}

/** Optional features, depending on which API keys are set on the server. */
export interface Features {
  claude: boolean;
  photos: boolean;
}

/** The picture to show for an idea, if it has one. */
export const imageOf = (idea: Pick<Idea, 'photo' | 'thumb'>): string | null => {
  const u = idea.photo || idea.thumb;
  return u && /^https:\/\//i.test(u) ? u : null;
};

/** A date idea suggested by Claude, not yet saved. */
export interface Suggestion {
  title: string;
  cat: CategoryId;
  cost: 1 | 2 | 3;
  note: string;
  location: string;
}
