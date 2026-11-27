'use client';

import { useState, type FormEvent } from 'react';
import { CATEGORIES, type CategoryId } from '@/lib/categories';
import type { IdeaChanges } from '@/lib/client/api';
import type { Idea } from '@/lib/types';
import type { IdeaCreateInput } from '@/lib/validation';
import { IdeaCard } from './IdeaCard';

export type Tab = 'all' | CategoryId | 'fav' | 'tiktok';

const TABS: { id: Tab; name: string }[] = [
  { id: 'all', name: 'All' },
  ...CATEGORIES,
  { id: 'fav', name: '♥ Favourites' },
  { id: 'tiktok', name: 'From TikTok' },
];

const inTab = (x: Idea, tab: Tab) =>
  tab === 'all' || (tab === 'fav' ? x.fav : tab === 'tiktok' ? x.source === 'tiktok' : x.cat === tab);

interface Props {
  ideas: Idea[];
  tab: Tab;
  onTab: (tab: Tab) => void;
  query: string;
  onQuery: (q: string) => void;
  highlightId: string | null;
  onUpdate: (id: string, changes: IdeaChanges) => void;
  onDone: (idea: Idea) => void;
  onRemove: (id: string) => void;
  onPlay: (idea: Idea) => void;
  onCreate: (idea: IdeaCreateInput) => Promise<Idea | null>;
}

export function IdeaBrowser({
  ideas,
  tab,
  onTab,
  query,
  onQuery,
  highlightId,
  onUpdate,
  onDone,
  onRemove,
  onPlay,
  onCreate,
}: Props) {
  const open = ideas.filter((x) => !x.done);
  const q = query.trim().toLowerCase();
  const list = open
    .filter((x) => inTab(x, tab))
    .filter((x) => !q || [x.title, x.note, x.location, x.author].join(' ').toLowerCase().includes(q))
    .sort((a, b) => Number(b.fav) - Number(a.fav) || +new Date(b.created_at) - +new Date(a.created_at));

  return (
    <main className="band">
      <div className="wrap">
        <div className="head">
          <h2>Our ideas</h2>
          <input
            className="search"
            type="search"
            placeholder="Search ideas, places, @creators"
            aria-label="Search ideas"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
          />
        </div>

        <div className="tabs" role="toolbar" aria-label="Categories">
          {TABS.map((t) => (
            <button key={t.id} aria-pressed={tab === t.id} onClick={() => onTab(t.id)}>
              {t.name}
              <span className="n">{open.filter((x) => inTab(x, t.id)).length}</span>
            </button>
          ))}
        </div>

        <div className="grid">
          {list.length ? (
            list.map((idea) => (
              <IdeaCard
                key={idea.id}
                idea={idea}
                highlight={idea.id === highlightId}
                onUpdate={onUpdate}
                onDone={onDone}
                onRemove={onRemove}
                onPlay={onPlay}
              />
            ))
          ) : (
            <div className="empty">
              {q
                ? 'No ideas match that search.'
                : 'Nothing here yet. Paste a TikTok link above, add one by hand, or ask Claude.'}
            </div>
          )}
        </div>

        <AddIdeaForm
          defaultCat={CATEGORIES.some((c) => c.id === tab) ? (tab as CategoryId) : 'activities'}
          onCreate={onCreate}
        />
      </div>
    </main>
  );
}

function AddIdeaForm({ defaultCat, onCreate }: { defaultCat: CategoryId; onCreate: Props['onCreate'] }) {
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [cost, setCost] = useState(2);
  const [cat, setCat] = useState<CategoryId | null>(null); // null = follow the open tab

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const created = await onCreate({ title, note, cost: cost as Idea['cost'], cat: cat ?? defaultCat });
    if (created) {
      setTitle('');
      setNote('');
    }
  }

  return (
    <details className="add-wrap">
      <summary>Add an idea by hand</summary>
      <form className="add" onSubmit={submit} autoComplete="off">
        <input
          className="t"
          placeholder="e.g. Sushi at the place near work"
          required
          maxLength={120}
          aria-label="Idea"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <select aria-label="Category" value={cat ?? defaultCat} onChange={(e) => setCat(e.target.value as CategoryId)}>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select aria-label="Cost" value={cost} onChange={(e) => setCost(+e.target.value)}>
          <option value={1}>£</option>
          <option value={2}>££</option>
          <option value={3}>£££</option>
        </select>
        <button className="btn-c" type="submit">
          Add
        </button>
        <input
          className="wide"
          placeholder="Note (optional): where, when, what to book"
          maxLength={300}
          aria-label="Note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </form>
    </details>
  );
}
