'use client';

import { useState } from 'react';
import { categoryName } from '@/lib/categories';
import { imageOf, type Idea } from '@/lib/types';

interface Props {
  idea: Pick<Idea, 'photo' | 'thumb' | 'cat'>;
  className?: string;
  eager?: boolean;
}

/**
 * An idea's picture. Without one (or if it fails to load) it shows the category name
 * set large in the display face, so cards without photos still look intentional.
 */
export function Photo({ idea, className = '', eager = false }: Props) {
  const src = imageOf(idea);
  const [failed, setFailed] = useState<string | null>(null);

  if (!src || failed === src) {
    return (
      <div className={`photo photo-empty cat-${idea.cat} ${className}`} aria-hidden="true">
        <span>{categoryName(idea.cat)}</span>
      </div>
    );
  }
  return (
    <div className={`photo ${className}`}>
      {/* Photos come from many hosts (Supabase, TikTok, Pexels), so a plain img is simplest here. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        loading={eager ? 'eager' : 'lazy'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(src)}
      />
    </div>
  );
}
