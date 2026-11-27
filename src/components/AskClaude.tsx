'use client';

import { useState, type FormEvent } from 'react';
import { categoryName, money } from '@/lib/categories';
import { api, errorMessage, AuthError } from '@/lib/client/api';
import type { Idea, Suggestion } from '@/lib/types';
import type { IdeaCreateInput } from '@/lib/validation';

const PRESETS = [
  'Cosy night in, no spending',
  'Something adventurous this weekend',
  'Fancy anniversary dinner',
  'Rainy day, under £30',
  'A romantic weekend away in Europe',
];

interface Props {
  existingTitles: string[];
  onAdd: (idea: IdeaCreateInput) => Promise<Idea | null>;
  onLocked: () => void;
}

export function AskClaude({ existingTitles, onAdd, onLocked }: Props) {
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('Suggestions will appear here.');
  const [sugs, setSugs] = useState<(Suggestion & { added: boolean })[]>([]);

  async function ask(text: string) {
    if (busy) return;
    setBusy(true);
    setSugs([]);
    setMessage('Thinking up ideas…');
    try {
      const ideas = await api.suggest(text.trim(), existingTitles);
      setSugs(ideas.map((s) => ({ ...s, added: false })));
      setMessage(ideas.length ? '' : 'No ideas came back. Try rephrasing.');
    } catch (e) {
      if (e instanceof AuthError) onLocked();
      setMessage(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function add(i: number) {
    const s = sugs[i];
    if (!s || s.added) return;
    setSugs((list) => list.map((x, j) => (j === i ? { ...x, added: true } : x)));
    const { added: _added, ...idea } = s;
    if (!(await onAdd(idea))) setSugs((list) => list.map((x, j) => (j === i ? { ...x, added: false } : x)));
  }

  return (
    <section className="band ai">
      <div className="wrap">
        <div>
          <h2>Stuck? Ask Claude</h2>
          <p>
            Describe the mood, budget, weather or where you are. Claude suggests three ideas you can add in one tap.
          </p>
          <div className="presets">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setPrompt(p);
                  void ask(p);
                }}
              >
                {p}
              </button>
            ))}
          </div>
          <form
            className="ask"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              void ask(prompt);
            }}
          >
            <input
              placeholder="Rainy Sunday, under £30, something cosy"
              aria-label="What are you in the mood for?"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
            <button className="btn-c" type="submit" disabled={busy}>
              {busy ? 'Asking…' : 'Ask'}
            </button>
          </form>
        </div>
        <div className="sugs" aria-live="polite">
          {message && <p className="status">{message}</p>}
          {sugs.map((s, i) => (
            <div className="sug" key={`${s.title}-${i}`}>
              <h3>{s.title}</h3>
              <button onClick={() => void add(i)} disabled={s.added}>
                {s.added ? 'Added ✓' : 'Add'}
              </button>
              <p>
                <span className="cost">{money(s.cost)}</span> · {categoryName(s.cat)}
                {s.location ? ` · ${s.location}` : ''}
                {s.note ? ` · ${s.note}` : ''}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
