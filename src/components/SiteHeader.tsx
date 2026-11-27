'use client';

import Link from 'next/link';
import { TABS, ideasForTab, type Tab } from '@/lib/tabs';
import type { Account, Idea } from '@/lib/types';

interface Props {
  account: Account | null;
  /** Number of ideas you've both said yes to, shown on the "Both say yes" link. */
  matchCount?: number;
  onAdd?: () => void;
  /** Omit to hide the tab bar (e.g. on the swipe page). */
  tabs?: { ideas: Idea[]; tab: Tab; onTab: (tab: Tab) => void; matches: ReadonlySet<string> };
  current?: 'home' | 'swipe';
}

/** Wordmark, actions, account, and the category tabs (which stay pinned while scrolling). */
export function SiteHeader({ account, matchCount = 0, onAdd, tabs, current = 'home' }: Props) {
  const initial = (account?.user.name || account?.user.email || '?').trim().charAt(0).toUpperCase();
  return (
    <>
      <header className="masthead">
        <Link className="wordmark" href="/" onClick={() => tabs?.onTab('all')}>
          {account?.couple?.name || 'Our Date Nights'}
        </Link>
        <nav className="mast-actions" aria-label="Main">
          <Link className={`mast-link${current === 'swipe' ? ' is-current' : ''}`} href="/swipe">
            Both say yes
            {matchCount > 0 && <span className="badge">{matchCount}</span>}
          </Link>
          {onAdd && (
            <button className="btn btn-light mast-add" onClick={onAdd}>
              Add an idea
            </button>
          )}
          <Link className="avatar" href="/account" aria-label="Your account" title="Your account">
            {initial}
          </Link>
        </nav>
      </header>
      {onAdd && (
        <button className="fab" onClick={onAdd} aria-label="Add an idea">
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
            <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        </button>
      )}
      {tabs && (
        <nav className="tabbar" aria-label="Categories">
          <div className="tabs">
            {TABS.map((t) => {
              const n = ideasForTab(tabs.ideas, t.id, tabs.matches).length;
              if (t.id === 'matches' && n === 0) return null;
              return (
                <button
                  key={t.id}
                  className="tab"
                  aria-current={tabs.tab === t.id ? 'page' : undefined}
                  onClick={() => tabs.onTab(t.id)}
                >
                  {t.name}
                  {n > 0 && <span className="tab-n">{n}</span>}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}
