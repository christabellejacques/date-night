import { CATEGORIES, type CategoryId } from './categories';
import type { Idea } from './types';

export type Tab = 'all' | CategoryId | 'fav' | 'done';

export const TABS: { id: Tab; name: string }[] = [
  { id: 'all', name: 'Everything' },
  ...CATEGORIES,
  { id: 'fav', name: 'Favourites' },
  { id: 'done', name: 'Been there' },
];

export const isCategoryTab = (tab: Tab): tab is CategoryId => CATEGORIES.some((c) => c.id === tab);

/** The ideas a tab shows. "Been there" shows finished dates; every other tab shows ones still to do. */
export function ideasForTab(ideas: Idea[], tab: Tab): Idea[] {
  if (tab === 'done') return ideas.filter((x) => x.done);
  const open = ideas.filter((x) => !x.done);
  if (tab === 'all') return open;
  if (tab === 'fav') return open.filter((x) => x.fav);
  return open.filter((x) => x.cat === tab);
}
