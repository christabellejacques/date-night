'use client';

import { useEffect, useRef, useState } from 'react';
import { categoryName, describeIdea, money } from '@/lib/categories';
import { isCategoryTab, type Tab } from '@/lib/tabs';
import { imageOf, type Idea } from '@/lib/types';
import { Photo } from './Photo';

interface Props {
  ideas: Idea[];
  tab: Tab;
  onDone: (idea: Idea) => void;
  onWatch: (idea: Idea) => void;
  onEdit: (idea: Idea) => void;
  onPlan: (idea: Idea) => void;
  matches: ReadonlySet<string>;
}

const BUDGETS = [
  { max: 3, label: 'Any budget' },
  { max: 2, label: 'Up to ££' },
  { max: 1, label: '£ only' },
];

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Full-width photo of the date you draw. Draws from the tab you're on. */
export function Hero({ ideas, tab, onDone, onWatch, onEdit, onPlan, matches }: Props) {
  const [maxCost, setMaxCost] = useState(3);
  const [drawnId, setDrawnId] = useState<string | null>(null);
  const [shuffling, setShuffling] = useState<Idea | null>(null);
  const [doneId, setDoneId] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );

  const open = ideas.filter((x) => !x.done || x.id === doneId);
  const scope = isCategoryTab(tab)
    ? open.filter((x) => x.cat === tab)
    : tab === 'fav'
      ? open.filter((x) => x.fav)
      : tab === 'matches'
        ? open.filter((x) => matches.has(x.id))
        : open;
  const pool = scope.filter((x) => x.cost <= maxCost && x.id !== doneId);
  const drawn = ideas.find((x) => x.id === drawnId) ?? null;
  const shown = shuffling ?? drawn;
  // Before drawing, show a favourite (or any idea) with a photo as the cover.
  const cover = !shown ? (pool.find((x) => x.fav && imageOf(x)) ?? pool.find((x) => imageOf(x)) ?? null) : null;
  const scopeName = isCategoryTab(tab)
    ? categoryName(tab).toLowerCase()
    : tab === 'fav'
      ? 'your favourites'
      : tab === 'matches'
        ? 'the ideas you both said yes to'
        : 'everything';

  function draw() {
    setDoneId(null);
    if (!pool.length) return;
    let pick = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && pick.id === drawnId) pick = pool.find((x) => x.id !== drawnId) ?? pick;
    if (reducedMotion() || pool.length < 2) {
      setDrawnId(pick.id);
      return;
    }
    let n = 0;
    timer.current = setInterval(() => {
      setShuffling(pool[Math.floor(Math.random() * pool.length)]);
      if (++n > 8) {
        if (timer.current) clearInterval(timer.current);
        setShuffling(null);
        setDrawnId(pick.id);
      }
    }, 90);
  }

  const backdrop = shown ?? cover;

  return (
    <section className={`hero${shuffling ? ' is-shuffling' : ''}`} id="top">
      {backdrop ? (
        <Photo key={backdrop.id} idea={backdrop} className="hero-photo" eager />
      ) : (
        <div className="photo hero-photo hero-plain" aria-hidden="true" />
      )}
      <div className="hero-inner">
        {shown ? (
          <div className="hero-copy" aria-live="polite">
            <p className="hero-kicker">{describeIdea(shown)}</p>
            <h1 className="hero-title">{shown.title}</h1>
            {!shuffling && (
              <>
                {doneId === shown.id ? (
                  <p className="hero-note">Saved to Been there. Have a lovely time.</p>
                ) : (
                  shown.note && <p className="hero-note">{shown.note}</p>
                )}
                <div className="hero-actions">
                  {doneId !== shown.id && (
                    <>
                      <button className="btn btn-sun" onClick={() => onPlan(shown)}>
                        {shown.planned_for ? 'Change plan' : 'Plan it'}
                      </button>
                      <button
                        className="btn btn-glass"
                        onClick={() => {
                          onDone(shown);
                          setDoneId(shown.id);
                        }}
                      >
                        We did it
                      </button>
                    </>
                  )}
                  {shown.video_id && (
                    <button className="btn btn-glass" onClick={() => onWatch(shown)}>
                      Watch the TikTok
                    </button>
                  )}
                  <button className="btn btn-glass" onClick={draw} disabled={!pool.length}>
                    Draw again
                  </button>
                  <button className="text-btn on-dark" onClick={() => onEdit(shown)}>
                    Edit
                  </button>
                  <span className="hero-cost" aria-label={`Cost ${money(shown.cost)}`}>
                    {money(shown.cost)}
                  </span>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="hero-copy">
            <h1 className="hero-title">What are we doing tonight?</h1>
            <p className="hero-note">
              {pool.length
                ? `Draw from ${scopeName}: ${pool.length} idea${pool.length > 1 ? 's' : ''} you haven’t done yet.`
                : `Nothing in ${scopeName} at this budget yet. Add an idea or paste a TikTok below.`}
            </p>
            <div className="hero-actions">
              <button className="btn btn-sun btn-big" onClick={draw} disabled={!pool.length}>
                Draw a date
              </button>
            </div>
          </div>
        )}
        <div className="budget" role="group" aria-label="Budget">
          {BUDGETS.map((b) => (
            <button key={b.max} aria-pressed={maxCost === b.max} onClick={() => setMaxCost(b.max)}>
              {b.label}
            </button>
          ))}
        </div>
        {cover && !shown && <p className="hero-caption">Pictured: {cover.title}</p>}
      </div>
    </section>
  );
}
