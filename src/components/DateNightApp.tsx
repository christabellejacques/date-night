'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { categoryName } from '@/lib/categories';
import { useIdeas } from '@/lib/client/useIdeas';
import { useStatusRedirect } from '@/lib/client/useStatusRedirect';
import { isCategoryTab, type Tab } from '@/lib/tabs';
import { extractUrl } from '@/lib/text';
import type { Idea } from '@/lib/types';
import type { IdeaCreateInput } from '@/lib/validation';
import { AskClaude } from './AskClaude';
import { Hero } from './Hero';
import { IdeaDialog } from './IdeaDialog';
import { IdeaGrid } from './IdeaGrid';
import { LinkImporter } from './LinkImporter';
import { PlanDialog } from './PlanDialog';
import { PlayerDialog } from './PlayerDialog';
import { SiteHeader } from './SiteHeader';
import { Toast, type ToastState } from './Toast';
import { UpNext } from './UpNext';

/** Reads a link shared to the site (Android share sheet, iOS Shortcut): /?url=… or /?text=… */
function takeSharedLink(): string | null {
  const p = new URLSearchParams(window.location.search);
  const raw = [p.get('url'), p.get('text'), p.get('title')].filter(Boolean).join(' ');
  if (!raw) return null;
  window.history.replaceState(null, '', window.location.pathname);
  return extractUrl(raw);
}

type Sheet = { type: 'create' } | { type: 'edit'; id: string } | { type: 'plan'; id: string } | null;

export function DateNightApp() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const notify = useCallback((message: string, undo?: () => void) => setToast({ id: Date.now(), message, undo }), []);
  const closeToast = useCallback(() => setToast(null), []);

  const store = useIdeas(notify);
  const { status, ideas, features, votes, account, update, create, remove, setPhoto, importLink } = store;
  useStatusRedirect(status);

  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [playing, setPlaying] = useState<Idea | null>(null);
  const [importing, setImporting] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);

  const markDone = useCallback(
    (idea: Idea) => {
      void update(idea.id, { done: true, done_at: new Date().toISOString() });
      notify(`“${idea.title}” moved to Been there`, () => void update(idea.id, { done: false, done_at: null }));
    },
    [update, notify],
  );

  const handleImport = useCallback(
    async (url: string): Promise<boolean> => {
      setImporting(true);
      const result = await importLink(url);
      setImporting(false);
      if (!result) return false;
      const { idea, duplicate } = result;
      notify(duplicate ? `Already saved: “${idea.title}”` : `Added “${idea.title}” to ${categoryName(idea.cat)}`);
      setTab(idea.done ? 'done' : idea.cat);
      setQuery('');
      setHighlightId(idea.id);
      return true;
    },
    [importLink, notify],
  );

  const addIdea = useCallback(
    async (input: IdeaCreateInput & { autoPhoto?: boolean }) => {
      const idea = await create(input);
      if (idea) {
        notify(`Added “${idea.title}”`);
        setHighlightId(idea.id);
      }
      return idea;
    },
    [create, notify],
  );

  const chooseTab = useCallback((t: Tab) => {
    setTab(t);
    setQuery('');
  }, []);

  // Import a link that was shared to the site, once we're signed in.
  const sharedHandled = useRef(false);
  useEffect(() => {
    if (status !== 'ready' || sharedHandled.current) return;
    const t = setTimeout(() => {
      sharedHandled.current = true;
      const url = takeSharedLink();
      if (url) void handleImport(url);
    }, 0);
    return () => clearTimeout(t);
  }, [status, handleImport]);

  // Scroll a new card into view and highlight it briefly.
  useEffect(() => {
    if (!highlightId) return;
    const card = document.querySelector(`[data-card="${CSS.escape(highlightId)}"]`);
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    card?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'center' });
    const t = setTimeout(() => setHighlightId(null), 3000);
    return () => clearTimeout(t);
  }, [highlightId]);

  if (status === 'signed_out' || status === 'no_couple') return <p className="simple-loading">One moment…</p>;

  const editing = sheet?.type === 'edit' ? ideas.find((x) => x.id === sheet.id) : undefined;
  const planning = sheet?.type === 'plan' ? ideas.find((x) => x.id === sheet.id) : undefined;
  const openEdit = (idea: Idea) => setSheet({ type: 'edit', id: idea.id });
  const openCreate = () => setSheet({ type: 'create' });
  const openPlan = (idea: Idea) => setSheet({ type: 'plan', id: idea.id });
  const matches = new Set(votes.matches);
  const names: Record<string, string> = Object.fromEntries(
    (account?.members ?? []).map((m) => [m.user_id, m.you ? 'you' : m.display_name || 'your partner']),
  );

  return (
    <>
      <SiteHeader
        account={account}
        matchCount={votes.matches.length}
        onAdd={openCreate}
        tabs={{ ideas, tab, onTab: chooseTab, matches }}
      />
      <main>
        <UpNext ideas={ideas} onDone={markDone} onPlan={openPlan} />
        <Hero
          ideas={ideas}
          tab={tab}
          onDone={markDone}
          onWatch={setPlaying}
          onEdit={openEdit}
          onPlan={openPlan}
          matches={matches}
        />
        <LinkImporter busy={importing} onImport={handleImport} onInvalid={() => notify('Paste a link first')} />
        {status === 'loading' ? (
          <section className="ideas">
            <p className="empty">Loading your ideas…</p>
          </section>
        ) : status === 'error' ? (
          <section className="ideas">
            <div className="empty">
              <p>Couldn’t load your ideas: {store.loadError}</p>
              <button className="btn btn-cherry" onClick={() => void store.refresh()}>
                Try again
              </button>
            </div>
          </section>
        ) : (
          <IdeaGrid
            ideas={ideas}
            tab={tab}
            query={query}
            onQuery={setQuery}
            highlightId={highlightId}
            onUpdate={update}
            onDone={markDone}
            onEdit={openEdit}
            onPlay={setPlaying}
            onPlan={openPlan}
            onAdd={openCreate}
            matches={matches}
            names={names}
          />
        )}
        <AskClaude
          enabled={features.claude}
          existingTitles={ideas.map((x) => x.title)}
          onAdd={addIdea}
          onLocked={() => void store.refresh()}
        />
      </main>
      <footer className="site-foot">
        <span>Our Date Nights</span>
        {store.syncedAt && (
          <span>
            Up to date as of {store.syncedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
        <Link className="text-btn" href="/account">
          Account and invite
        </Link>
      </footer>

      {sheet && (sheet.type === 'create' || editing) && (
        <IdeaDialog
          key={sheet.type === 'edit' ? sheet.id : 'new'}
          mode={
            editing
              ? { type: 'edit', idea: editing }
              : { type: 'create', cat: isCategoryTab(tab) ? tab : 'restaurants' }
          }
          features={features}
          onCreate={addIdea}
          onUpdate={update}
          onSetPhoto={setPhoto}
          onDelete={remove}
          onClose={() => setSheet(null)}
        />
      )}
      {planning && (
        <PlanDialog
          key={planning.id}
          idea={planning}
          onSave={(id, changes) => void update(id, changes)}
          onClose={() => setSheet(null)}
        />
      )}
      <PlayerDialog idea={playing} onClose={() => setPlaying(null)} />
      <Toast toast={toast} onClose={closeToast} />
    </>
  );
}
