'use client';

import { useState, type FormEvent } from 'react';
import { describeIdea, money } from '@/lib/categories';
import { AuthError, api, errorMessage } from '@/lib/client/api';
import type { Idea, Suggestion } from '@/lib/types';
import type { IdeaCreateInput } from '@/lib/validation';

const PRESETS = [
  'A cosy night in that costs nothing',
  'Something adventurous this weekend',
  'A special anniversary dinner',
  'A rainy Sunday under £30',
  'A romantic weekend away in Europe',
];

interface Props {
  enabled: boolean;
  existingTitles: string[];
  onAdd: (idea: IdeaCreateInput) => Promise<Idea | null>;
  onLocked: () => void;
}

export function AskClaude({ enabled, existingTitles, onAdd, onLocked }: Props) {
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [sugs, setSugs] = useState<(Suggestion & { added: boolean })[]>([]);

  async function ask(text: string) {
    if (busy || !enabled) return;
    setBusy(true);
    setSugs([]);
    setMessage('Thinking of ideas…');
    try {
      const ideas = await api.suggest(text.trim(), existingTitles);
      setSugs(ideas.map((s) => ({ ...s, added: false })));
      setMessage(ideas.length ? '' : 'No ideas came back. Try describing it differently.');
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
    <section className="ask" aria-labelledby="ask-heading">
      <div className="ask-intro">
        <h2 id="ask-heading">Stuck for ideas?</h2>
        {enabled ? (
          <p>
            Tell Claude the mood, the budget or the weather, and it will suggest three dates you can add in one tap.
          </p>
        ) : (
          <p>
            Claude can suggest new dates here. To turn it on, add an <code>ANTHROPIC_API_KEY</code> to your settings
            (see the README).
          </p>
        )}
        <form
          className="ask-form"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void ask(prompt);
          }}
        >
          <input
            placeholder="e.g. a rainy Sunday, under £30, something cosy"
            aria-label="What are you in the mood for?"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            disabled={!enabled}
          />
          <button className="btn btn-sun" type="submit" disabled={busy || !enabled}>
            {busy ? 'Asking…' : 'Ask Claude'}
          </button>
        </form>
        <div className="presets">
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              disabled={!enabled || busy}
              onClick={() => {
                setPrompt(p);
                void ask(p);
              }}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="ask-results" aria-live="polite">
        {message && <p className="ask-status">{message}</p>}
        {sugs.map((s, i) => (
          <div className="sug" key={`${s.title}-${i}`}>
            <p className="card-line">
              <span>{describeIdea(s)}</span>
              <span className="cost">{money(s.cost)}</span>
            </p>
            <h3>{s.title}</h3>
            {s.note && <p className="sug-note">{s.note}</p>}
            <button className="btn btn-light" onClick={() => void add(i)} disabled={s.added}>
              {s.added ? 'Added' : 'Add to our ideas'}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
