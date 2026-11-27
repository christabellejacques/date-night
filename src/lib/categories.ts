export const CATEGORY_IDS = ['restaurants', 'activities', 'home', 'outdoors', 'travel'] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export const CATEGORIES: { id: CategoryId; name: string }[] = [
  { id: 'restaurants', name: 'Restaurants' },
  { id: 'activities', name: 'Activities' },
  { id: 'home', name: 'At home' },
  { id: 'outdoors', name: 'Outdoors' },
  { id: 'travel', name: 'Travel' },
];

export const SOURCES = ['tiktok', 'instagram', 'youtube', 'web'] as const;
export type Source = (typeof SOURCES)[number];

export const SOURCE_LABEL: Record<Source, string> = {
  tiktok: 'TikTok',
  instagram: 'Instagram',
  youtube: 'YouTube',
  web: 'Link',
};

export const categoryName = (id: string): string => CATEGORIES.find((c) => c.id === id)?.name ?? 'Activities';

/** 1 → "£", 2 → "££", 3 → "£££" */
export const money = (cost: number): string => '£'.repeat(Math.max(1, Math.min(3, Math.round(cost) || 1)));
