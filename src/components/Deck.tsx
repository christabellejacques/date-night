'use client';

import { useEffect, useRef, useState } from 'react';
import { CATEGORIES, categoryName, money } from '@/lib/categories';
import type { Idea } from '@/lib/types';

interface Props {
  ideas: Idea[];
  onDone: (idea: Idea) => void;
  onWatch: (idea: Idea) => void;
}

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The hero: pick a category and budget, then draw a random card from the ideas you haven't done. */
export function Deck({ ideas, onDone, onWatch }: Props) {
  const [cat, setCat] = useState('all');
  const [maxCost, setMaxCost] = useState(3);
  const [drawnId, setDrawnId] = useState<string | null>(null);
  const [shuffling, setShuffling] = useState<Idea | null>(null);
  const [flip, setFlip] = useState(false);
  const [justDone, setJustDone] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );

  const pool = ideas.filter((x) => !x.done && (cat === 'all' || x.cat === cat) && x.cost <= maxCost);
  const drawn = ideas.find((x) => x.id === drawnId) ?? null;
  const shown = shuffling ?? drawn;

  function draw() {
    setJustDone(false);
    if (!pool.length) {
      setDrawnId('');
      return;
    }
    let pick = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && pick.id === drawnId) pick = pool.find((x) => x.id !== drawnId) ?? pick;
    if (reducedMotion() || pool.length < 2) {
      setDrawnId(pick.id);
      return;
    }
    let n = 0;
    timer.current = setInterval(() => {
      setShuffling(pool[Math.floor(Math.random() * pool.length)]);
      if (++n > 9) {
        if (timer.current) clearInterval(timer.current);
        setShuffling(null);
        setDrawnId(pick.id);
        setFlip(true);
        setTimeout(() => setFlip(false), 500);
      }
    }, 70);
  }

  const empty = drawnId === '';

  return (
    <header className="band hero">
      <div className="wrap">
        <div>
          <h1>What are we doing tonight?</h1>
          <p className="lede">
            Our shared deck of date ideas. Pick a category and budget, draw a card, and if it’s a yes, go.
          </p>
          <div className="ctrls">
            <select aria-label="Category to draw from" value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="all">Any category</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select aria-label="Budget" value={maxCost} onChange={(e) => setMaxCost(+e.target.value)}>
              <option value={3}>Any budget</option>
              <option value={1}>£ only</option>
              <option value={2}>Up to ££</option>
            </select>
            <button className="btn-sun" onClick={draw} disabled={!!shuffling}>
              Draw a date
            </button>
          </div>
          <p className="pool">
            {pool.length
              ? `${pool.length} card${pool.length > 1 ? 's' : ''} in this deck`
              : 'No cards match. Add some ideas below.'}
          </p>
        </div>

        <div className="deck" aria-live="polite">
          <div className="back" />
          <div className="back" />
          <article className={`drawn${flip ? ' flip' : ''}`}>
            {empty ? (
              <>
                <div className="cat">Empty deck</div>
                <h2>No ideas match</h2>
                <p className="note">Try another category or budget, or add a few ideas.</p>
              </>
            ) : shown ? (
              <>
                <div className="cat">
                  {categoryName(shown.cat)}
                  {!shuffling && shown.location ? ` · ${shown.location}` : ''}
                </div>
                <h2>{shown.title}</h2>
                {!shuffling && (
                  <>
                    <p className="note">{justDone ? 'Saved to “Dates we’ve been on”.' : shown.note}</p>
                    {!justDone && (
                      <div className="meta">
                        <button
                          onClick={() => {
                            onDone(shown);
                            setJustDone(true);
                          }}
                        >
                          We did it ✓
                        </button>
                        {shown.video_id && (
                          <button className="alt" onClick={() => onWatch(shown)}>
                            Watch it
                          </button>
                        )}
                        <button className="alt" onClick={draw}>
                          Draw again
                        </button>
                        <span className="cost">{money(shown.cost)}</span>
                      </div>
                    )}
                  </>
                )}
              </>
            ) : (
              <>
                <div className="cat">Shuffle me</div>
                <h2>Tap “Draw a date”</h2>
                <p className="note">We’ll pull a random idea you haven’t done yet.</p>
              </>
            )}
          </article>
        </div>
      </div>
    </header>
  );
}
