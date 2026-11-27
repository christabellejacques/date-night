'use client';

import { TABS, ideasForTab, type Tab } from '@/lib/tabs';
import type { Idea } from '@/lib/types';

interface Props {
  ideas: Idea[];
  tab: Tab;
  onTab: (tab: Tab) => void;
  onAdd: () => void;
  onLock: () => void;
}

/** Wordmark, actions and the category tabs. The tabs stay pinned to the top while scrolling. */
export function SiteHeader({ ideas, tab, onTab, onAdd, onLock }: Props) {
  return (
    <>
      <header className="masthead">
        <a className="wordmark" href="#top" onClick={() => onTab('all')}>
          Our Date Nights
        </a>
        <div className="mast-actions">
          <button className="btn btn-light" onClick={onAdd}>
            Add an idea
          </button>
          <button className="text-btn on-dark" onClick={onLock}>
            Lock
          </button>
        </div>
      </header>
      <nav className="tabbar" aria-label="Categories">
        <div className="tabs">
          {TABS.map((t) => {
            const n = ideasForTab(ideas, t.id).length;
            return (
              <button
                key={t.id}
                className="tab"
                aria-current={tab === t.id ? 'page' : undefined}
                onClick={() => onTab(t.id)}
              >
                {t.name}
                {n > 0 && <span className="tab-n">{n}</span>}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
