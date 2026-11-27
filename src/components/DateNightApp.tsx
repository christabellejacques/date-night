'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { categoryName } from '@/lib/categories';
import { useIdeas } from '@/lib/client/useIdeas';
import { extractUrl } from '@/lib/text';
import type { Idea } from '@/lib/types';
import type { IdeaCreateInput } from '@/lib/validation';
import { AskClaude } from './AskClaude';
import { Deck } from './Deck';
import { History } from './History';
import { IdeaBrowser, type Tab } from './IdeaBrowser';
import { LinkImporter } from './LinkImporter';
import { LoginScreen } from './LoginScreen';
import { PlayerDialog } from './PlayerDialog';
import { Toast, type ToastState } from './Toast';

/** Reads a link shared to the site (Android share sheet, iOS Shortcut): /?url=… or /?text=… */
function takeSharedLink(): string | null {
  const p = new URLSearchParams(window.location.search);
  const raw = [p.get('url'), p.get('text'), p.get('title')].filter(Boolean).join(' ');
  if (!raw) return null;
  window.history.replaceState(null, '', window.location.pathname);
  return extractUrl(raw);
}

export function DateNightApp() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const notify = useCallback((message: string, undo?: () => void) => setToast({ id: Date.now(), message, undo }), []);
  const closeToast = useCallback(() => setToast(null), []);

  const store = useIdeas(notify);
  const { status, ideas, update, create, remove, importLink } = store;

  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [playing, setPlaying] = useState<Idea | null>(null);
  const [importing, setImporting] = useState(false);

  const markDone = useCallback(
    (idea: Idea) => {
      void update(idea.id, { done: true, done_at: new Date().toISOString() });
      notify(`Lovely! “${idea.title}” is in your history`, () => void update(idea.id, { done: false, done_at: null }));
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
      setTab('all');
      setQuery('');
      setHighlightId(idea.id);
      return true;
    },
    [importLink, notify],
  );

  const addIdea = useCallback(
    async (input: IdeaCreateInput) => {
      const idea = await create(input);
      if (idea) notify('Added to the deck');
      return idea;
    },
    [create, notify],
  );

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

  // Scroll a newly imported card into view and highlight it briefly.
  useEffect(() => {
    if (!highlightId) return;
    const card = document.querySelector(`[data-card="${CSS.escape(highlightId)}"]`);
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    card?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'center' });
    const t = setTimeout(() => setHighlightId(null), 4000);
    return () => clearTimeout(t);
  }, [highlightId]);

  if (status === 'locked') return <LoginScreen onSignIn={store.signIn} />;

  return (
    <>
      <Deck ideas={ideas} onDone={markDone} onWatch={setPlaying} />
      <LinkImporter busy={importing} onImport={handleImport} onInvalid={() => notify('Paste a link first')} />
      {status === 'loading' ? (
        <main className="band">
          <div className="wrap">
            <div className="empty">Loading your ideas…</div>
          </div>
        </main>
      ) : status === 'error' ? (
        <main className="band">
          <div className="wrap">
            <div className="empty">
              Couldn’t load your ideas: {store.loadError}{' '}
              <button className="link" onClick={() => void store.refresh()}>
                Try again
              </button>
            </div>
          </div>
        </main>
      ) : (
        <IdeaBrowser
          ideas={ideas}
          tab={tab}
          onTab={setTab}
          query={query}
          onQuery={setQuery}
          highlightId={highlightId}
          onUpdate={update}
          onDone={markDone}
          onRemove={remove}
          onPlay={setPlaying}
          onCreate={addIdea}
        />
      )}
      <AskClaude existingTitles={ideas.map((x) => x.title)} onAdd={addIdea} onLocked={() => void store.refresh()} />
      <History ideas={ideas} onRedo={(id) => void update(id, { done: false, done_at: null })} />
      <footer className="band foot">
        <div className="wrap">
          {store.syncedAt &&
            `Synced ${store.syncedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}. `}
          <button className="link" onClick={() => void store.signOut()}>
            Lock
          </button>
        </div>
      </footer>
      <PlayerDialog idea={playing} onClose={() => setPlaying(null)} />
      <Toast toast={toast} onClose={closeToast} />
    </>
  );
}
