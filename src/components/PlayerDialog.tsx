'use client';

import { useEffect, useRef } from 'react';
import type { Idea } from '@/lib/types';

/** Modal that plays a saved TikTok in TikTok's embed player. */
export function PlayerDialog({ idea, onClose }: { idea: Idea | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (idea && !d.open) d.showModal();
    if (!idea && d.open) d.close();
  }, [idea]);

  const embeddable = idea?.source === 'tiktok' && /^\d+$/.test(idea.video_id ?? '');
  const link = idea?.url && /^https:\/\//i.test(idea.url) ? idea.url : null;

  return (
    <dialog
      ref={ref}
      className="player"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {idea && (
        <div className="player-in">
          <button className="close" onClick={onClose} aria-label="Close">
            ×
          </button>
          {embeddable && (
            <div className="frame">
              <iframe
                src={`https://www.tiktok.com/embed/v2/${idea.video_id}`}
                title={idea.title}
                allow="encrypted-media; fullscreen; picture-in-picture"
              />
            </div>
          )}
          <div className="p-info">
            <h3>{idea.title}</h3>
            <p>{[idea.location, idea.note].filter(Boolean).join(' · ')}</p>
            {link && (
              <a href={link} target="_blank" rel="noopener noreferrer">
                {idea.source === 'tiktok' ? 'Open in TikTok' : 'Open original'}
              </a>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
