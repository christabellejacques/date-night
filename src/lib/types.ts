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
}

/** A date idea suggested by Claude, not yet saved. */
export interface Suggestion {
  title: string;
  cat: CategoryId;
  cost: 1 | 2 | 3;
  note: string;
  location: string;
}
