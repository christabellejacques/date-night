'use client';

import type { IdeaChanges } from '@/lib/client/api';
import { TABS, ideasForTab, type Tab } from '@/lib/tabs';
import type { Idea } from '@/lib/types';
import { IdeaCard } from './IdeaCard';

interface Props {
  ideas: Idea[];
  tab: Tab;
  query: string;
  onQuery: (q: string) => void;
  highlightId: string | null;
  onUpdate: (id: string, changes: IdeaChanges) => void;
  onDone: (idea: Idea) => void;
  onEdit: (idea: Idea) => void;
  onPlay: (idea: Idea) => void;
  onPlan: (idea: Idea) => void;
  onAdd: () => void;
  matches: ReadonlySet<string>;
  /** user id → "you" / first name */
  names: Record<string, string>;
}

const HEADINGS: Partial<Record<Tab, string>> = {
  all: 'All our ideas',
  fav: 'Our favourites',
  matches: 'You both said yes',
  done: 'Dates we’ve been on',
};

export function IdeaGrid({
  ideas,
  tab,
  query,
  onQuery,
  highlightId,
  onUpdate,
  onDone,
  onEdit,
  onPlay,
  onPlan,
  onAdd,
  matches,
  names,
}: Props) {
  const q = query.trim().toLowerCase();
  const list = ideasForTab(ideas, tab, matches)
    .filter((x) => !q || [x.title, x.note, x.location, x.author].join(' ').toLowerCase().includes(q))
    .sort((a, b) =>
      tab === 'done'
        ? +new Date(b.done_at ?? 0) - +new Date(a.done_at ?? 0)
        : Number(b.fav) - Number(a.fav) || +new Date(b.created_at) - +new Date(a.created_at),
    );
  const heading = HEADINGS[tab] ?? TABS.find((t) => t.id === tab)?.name ?? 'Ideas';

  return (
    <section className="ideas" aria-labelledby="ideas-heading">
      <div className="ideas-head">
        <h2 id="ideas-heading">{heading}</h2>
        <input
          className="search"
          type="search"
          placeholder="Search names, places or @creators"
          aria-label="Search ideas"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
        />
      </div>

      {list.length ? (
        <div className="grid">
          {list.map((idea) => (
            <IdeaCard
              key={idea.id}
              idea={idea}
              highlight={idea.id === highlightId}
              onUpdate={onUpdate}
              onDone={onDone}
              onEdit={onEdit}
              onPlay={onPlay}
              onPlan={onPlan}
              matched={matches.has(idea.id)}
              addedBy={idea.created_by ? (names[idea.created_by] ?? null) : null}
            />
          ))}
        </div>
      ) : (
        <div className="empty">
          {q ? (
            <p>Nothing matches “{query}”.</p>
          ) : tab === 'done' ? (
            <p>When you tap “We did it” on a date, it’s kept here with the day you went.</p>
          ) : tab === 'fav' ? (
            <p>Tap the heart on any idea to keep it here.</p>
          ) : tab === 'matches' ? (
            <p>Ideas you’ve both said yes to on the Both say yes page show up here.</p>
          ) : (
            <>
              <p>No ideas here yet. Paste a TikTok link above, or add one yourself.</p>
              <button className="btn btn-cherry" onClick={onAdd}>
                Add an idea
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
