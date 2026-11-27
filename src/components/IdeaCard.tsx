'use client';

import { shortWhen } from '@/lib/calendar';
import { describeIdea, money } from '@/lib/categories';
import type { IdeaChanges } from '@/lib/client/api';
import type { Idea } from '@/lib/types';
import { Photo } from './Photo';

interface Props {
  idea: Idea;
  highlight: boolean;
  onUpdate: (id: string, changes: IdeaChanges) => void;
  onDone: (idea: Idea) => void;
  onEdit: (idea: Idea) => void;
  onPlay: (idea: Idea) => void;
  onPlan: (idea: Idea) => void;
  /** "you" or your partner's first name, when known. */
  addedBy: string | null;
  /** You've both said yes to it. */
  matched: boolean;
}

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export function IdeaCard({ idea, highlight, onUpdate, onDone, onEdit, onPlay, onPlan, addedBy, matched }: Props) {
  const playable = idea.source === 'tiktok' && !!idea.video_id;

  return (
    <article className={`card${highlight ? ' is-new' : ''}`} data-card={idea.id}>
      <div className="card-media">
        {playable ? (
          <button
            className="card-photo-btn"
            onClick={() => onPlay(idea)}
            aria-label={`Watch the TikTok for ${idea.title}`}
          >
            <Photo idea={idea} />
            <span className="play" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18">
                <path d="M8 5v14l11-7z" fill="currentColor" />
              </svg>
            </span>
          </button>
        ) : (
          <button className="card-photo-btn" onClick={() => onEdit(idea)} aria-label={`Edit ${idea.title}`}>
            <Photo idea={idea} />
          </button>
        )}
        <button
          className={`heart${idea.fav ? ' is-on' : ''}`}
          aria-pressed={idea.fav}
          aria-label={idea.fav ? 'Remove from favourites' : 'Add to favourites'}
          onClick={() => onUpdate(idea.id, { fav: !idea.fav })}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M12 20.5s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8c0 5.5-7.5 10.1-7.5 10.1z" />
          </svg>
        </button>
        {idea.photo_credit && idea.photo_credit_url && (
          <a className="credit" href={idea.photo_credit_url} target="_blank" rel="noopener noreferrer">
            Photo: {idea.photo_credit} on Pexels
          </a>
        )}
      </div>

      <div className="card-body">
        <p className="card-line">
          <span>{describeIdea(idea)}</span>
          <span className="cost">{money(idea.cost)}</span>
        </p>
        <h3 className="card-title">{idea.title}</h3>
        {!idea.done && (idea.planned_for || matched) && (
          <p className="card-flag">
            {idea.planned_for ? `Planned for ${shortWhen(new Date(idea.planned_for))}` : 'You both said yes'}
          </p>
        )}
        {idea.done && idea.done_at ? (
          <p className="card-note">We went on {dateFmt.format(new Date(idea.done_at))}</p>
        ) : (
          idea.note && <p className="card-note">{idea.note}</p>
        )}
        <div className="card-actions">
          {idea.done ? (
            <button className="text-btn" onClick={() => onUpdate(idea.id, { done: false, done_at: null })}>
              Do it again
            </button>
          ) : (
            <>
              <button className="text-btn" onClick={() => onPlan(idea)}>
                {idea.planned_for ? 'Change plan' : 'Plan it'}
              </button>
              <button className="text-btn" onClick={() => onDone(idea)}>
                We did it
              </button>
            </>
          )}
          <button className="text-btn" onClick={() => onEdit(idea)}>
            Edit
          </button>
          {idea.url && /^https:\/\//i.test(idea.url) && (
            <a className="text-btn" href={idea.url} target="_blank" rel="noopener noreferrer">
              {idea.source === 'tiktok' ? 'Open in TikTok' : 'Open link'}
            </a>
          )}
          {(addedBy || (idea.author && idea.source === 'tiktok')) && (
            <span className="card-by">
              {idea.author && idea.source === 'tiktok' ? `@${idea.author}` : ''}
              {idea.author && idea.source === 'tiktok' && addedBy ? ', ' : ''}
              {addedBy ? `added by ${addedBy}` : ''}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
