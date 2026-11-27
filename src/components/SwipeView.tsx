'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { describeIdea, money } from '@/lib/categories';
import { useIdeas } from '@/lib/client/useIdeas';
import { useStatusRedirect } from '@/lib/client/useStatusRedirect';
import type { Idea } from '@/lib/types';
import { Photo } from './Photo';
import { PlanDialog } from './PlanDialog';
import { SiteHeader } from './SiteHeader';
import { Toast, type ToastState } from './Toast';

const THRESHOLD = 110;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** "Both say yes": swipe privately; only ideas you both like are revealed. */
export function SwipeView() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const notify = useCallback((message: string, undo?: () => void) => setToast({ id: Date.now(), message, undo }), []);
  const store = useIdeas(notify);
  const { status, ideas, votes, account, vote, clearVotes, update } = store;
  useStatusRedirect(status);

  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState<'yes' | 'no' | null>(null);
  const [match, setMatch] = useState<Idea | null>(null);
  const [planning, setPlanning] = useState<Idea | null>(null);
  const drag = useRef<{ x: number; id: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const queue = useMemo(() => ideas.filter((x) => !x.done && votes.mine[x.id] === undefined), [ideas, votes.mine]);
  const current = queue[0] ?? null;
  const behind = queue[1] ?? null;
  const matchSet = new Set(votes.matches);
  const matches = ideas.filter((x) => matchSet.has(x.id) && !x.done);
  const partner = account?.members.find((m) => !m.you);

  const answer = useCallback(
    (yes: boolean) => {
      if (!current || leaving) return;
      const idea = current;
      const commit = async () => {
        setLeaving(null);
        setDx(0);
        if (await vote(idea.id, yes)) setMatch(idea);
      };
      if (reducedMotion()) return void commit();
      setLeaving(yes ? 'yes' : 'no');
      setTimeout(() => void commit(), 230);
    },
    [current, leaving, vote],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (match || planning || (e.target as HTMLElement)?.closest('input, textarea, dialog')) return;
      if (e.key === 'ArrowRight') answer(true);
      if (e.key === 'ArrowLeft') answer(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answer, match, planning]);

  function down(e: PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('button, a')) return;
    drag.current = { x: e.clientX, id: e.pointerId };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id === e.pointerId) setDx(e.clientX - drag.current.x);
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    setDragging(false);
    if (dx > THRESHOLD) answer(true);
    else if (dx < -THRESHOLD) answer(false);
    else setDx(0);
  }

  const offset = leaving === 'yes' ? 900 : leaving === 'no' ? -900 : dx;
  const cardStyle = {
    transform: `translateX(${offset}px) rotate(${offset / 22}deg)`,
    transition: dragging ? 'none' : 'transform 0.23s ease-out',
  };
  const hint = dx > 40 ? 'yes' : dx < -40 ? 'no' : null;

  return (
    <>
      <SiteHeader account={account} matchCount={votes.matches.length} current="swipe" />
      <main className="swipe-page">
        <section className="swipe-intro">
          <h1>Both say yes</h1>
          <p>
            Swipe right on dates you’d love, left on ones you wouldn’t.{' '}
            {partner
              ? `${partner.display_name || 'Your partner'} never sees your answers, only the ideas you’ve both said yes to.`
              : 'Once your partner joins, you’ll see the ideas you’ve both said yes to.'}
          </p>
          {status === 'ready' && (
            <p className="swipe-progress">
              {current ? `${queue.length} left to answer.` : 'All answered.'}{' '}
              {partner &&
                (votes.partnerVoted
                  ? `${partner.display_name || 'Your partner'} has answered ${votes.partnerVoted}.`
                  : `${partner.display_name || 'Your partner'} hasn’t started yet.`)}
            </p>
          )}
        </section>

        {status === 'loading' ? (
          <p className="empty">Loading your ideas…</p>
        ) : current ? (
          <section className="swipe-stage" aria-live="polite">
            {behind && (
              <div className="swipe-card is-behind" aria-hidden="true">
                <Photo idea={behind} className="swipe-photo" />
              </div>
            )}
            <div
              className="swipe-card"
              style={cardStyle}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
            >
              <Photo key={current.id} idea={current} className="swipe-photo" eager />
              {hint && (
                <span className={`swipe-stamp stamp-${hint}`}>{hint === 'yes' ? 'Yes please' : 'Not for us'}</span>
              )}
              <div className="swipe-text">
                <p>
                  {describeIdea(current)} <span className="cost">{money(current.cost)}</span>
                </p>
                <h2>{current.title}</h2>
                {current.note && <p className="swipe-note">{current.note}</p>}
              </div>
            </div>
            <div className="swipe-buttons">
              <button className="btn btn-outline btn-big" onClick={() => answer(false)} disabled={!!leaving}>
                Not for us
              </button>
              <button className="btn btn-cherry btn-big" onClick={() => answer(true)} disabled={!!leaving}>
                Yes please
              </button>
            </div>
            <p className="hint center">You can also use the ← and → keys, or drag the card.</p>
          </section>
        ) : (
          status === 'ready' && (
            <section className="swipe-done">
              <h2>{ideas.some((x) => !x.done) ? 'You’ve answered everything' : 'No ideas to swipe yet'}</h2>
              <p>
                {ideas.some((x) => !x.done)
                  ? 'Add more ideas and they’ll appear here. Changed your mind about some? Start again.'
                  : 'Add some ideas first, then come back and swipe.'}
              </p>
              <div className="swipe-done-actions">
                <Link className="btn btn-cherry" href="/">
                  Back to our ideas
                </Link>
                {Object.keys(votes.mine).length > 0 && (
                  <button className="btn btn-outline" onClick={() => void clearVotes()}>
                    Start again
                  </button>
                )}
              </div>
            </section>
          )
        )}

        {matches.length > 0 && (
          <section className="matches" aria-labelledby="matches-heading">
            <h2 id="matches-heading">You both said yes</h2>
            <div className="match-list">
              {matches.map((m) => (
                <article key={m.id} className="match">
                  <Photo idea={m} className="match-photo" />
                  <div>
                    <p className="card-line">
                      <span>{describeIdea(m)}</span>
                    </p>
                    <h3>{m.title}</h3>
                    <button className="text-btn" onClick={() => setPlanning(m)}>
                      {m.planned_for ? 'Change plan' : 'Plan it'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>

      {match && (
        <MatchDialog
          idea={match}
          partnerName={partner?.display_name || 'your partner'}
          onPlan={() => {
            setPlanning(match);
            setMatch(null);
          }}
          onClose={() => setMatch(null)}
        />
      )}
      {planning && (
        <PlanDialog
          idea={ideas.find((x) => x.id === planning.id) ?? planning}
          onSave={(id, changes) => void update(id, changes)}
          onClose={() => setPlanning(null)}
        />
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  );
}

function MatchDialog({
  idea,
  partnerName,
  onPlan,
  onClose,
}: {
  idea: Idea;
  partnerName: string;
  onPlan: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className="match-dialog" onClose={onClose} aria-labelledby="match-title">
      <Photo idea={idea} className="match-dialog-photo" />
      <div className="match-dialog-text">
        <p>It’s a match</p>
        <h2 id="match-title">{idea.title}</h2>
        <p className="match-dialog-sub">You and {partnerName} both said yes.</p>
        <div className="match-dialog-actions">
          <button className="btn btn-sun" onClick={onPlan}>
            Plan it
          </button>
          <button className="btn btn-glass" onClick={onClose}>
            Keep swiping
          </button>
        </div>
      </div>
    </dialog>
  );
}
