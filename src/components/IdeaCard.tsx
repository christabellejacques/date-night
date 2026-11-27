'use client';

import { useState } from 'react';
import { CATEGORIES, SOURCE_LABEL, money } from '@/lib/categories';
import type { IdeaChanges } from '@/lib/client/api';
import type { Idea } from '@/lib/types';

interface Props {
  idea: Idea;
  highlight: boolean;
  onUpdate: (id: string, changes: IdeaChanges) => void;
  onDone: (idea: Idea) => void;
  onRemove: (id: string) => void;
  onPlay: (idea: Idea) => void;
}

const https = (u: string | null) => (u && /^https:\/\//i.test(u) ? u : null);

export function IdeaCard({ idea, highlight, onUpdate, onDone, onRemove, onPlay }: Props) {
  const [thumbBroken, setThumbBroken] = useState(false);
  const thumb = thumbBroken ? null : https(idea.thumb);
  const link = https(idea.url);
  const hasMedia = !!(https(idea.thumb) || idea.video_id);

  return (
    <article className={`idea${highlight ? ' new' : ''}`} data-card={idea.id}>
      {hasMedia && (
        <button className="thumb" onClick={() => onPlay(idea)} aria-label={`Play ${idea.title}`}>
          {thumb && (
            // TikTok thumbnails are signed, expiring URLs, so next/image optimisation isn't useful here.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumb} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setThumbBroken(true)} />
          )}
          {idea.video_id && <span className="play">▶</span>}
          {idea.source && <span className="src">{SOURCE_LABEL[idea.source]}</span>}
        </button>
      )}
      <div className="body">
        <div className="top">
          <select
            aria-label="Category"
            value={idea.cat}
            onChange={(e) => onUpdate(idea.id, { cat: e.target.value as Idea['cat'] })}
          >
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Cost"
            value={idea.cost}
            onChange={(e) => onUpdate(idea.id, { cost: +e.target.value as Idea['cost'] })}
          >
            {([1, 2, 3] as const).map((n) => (
              <option key={n} value={n}>
                {money(n)}
              </option>
            ))}
          </select>
        </div>
        <h3>{idea.title}</h3>
        {idea.location && (
          <p>
            <strong>{idea.location}</strong>
          </p>
        )}
        {idea.note && <p>{idea.note}</p>}
        {idea.author && (
          <p className="by">
            {idea.source === 'tiktok' ? '@' : ''}
            {idea.author}
          </p>
        )}
        <div className="acts">
          <button
            className={idea.fav ? 'on' : ''}
            aria-pressed={idea.fav}
            onClick={() => onUpdate(idea.id, { fav: !idea.fav })}
          >
            {idea.fav ? '♥ Loved' : '♡ Love'}
          </button>
          <button onClick={() => onDone(idea)}>✓ Done</button>
          {link && (
            <a href={link} target="_blank" rel="noopener noreferrer">
              Open
            </a>
          )}
          <button onClick={() => onRemove(idea.id)}>Delete</button>
        </div>
      </div>
    </article>
  );
}
