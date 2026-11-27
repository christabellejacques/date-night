'use client';

import { categoryName } from '@/lib/categories';
import type { Idea } from '@/lib/types';

const fmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export function History({ ideas, onRedo }: { ideas: Idea[]; onRedo: (id: string) => void }) {
  const done = ideas.filter((x) => x.done).sort((a, b) => +new Date(b.done_at ?? 0) - +new Date(a.done_at ?? 0));

  return (
    <section className="band">
      <div className="wrap">
        <div className="head">
          <h2>Dates we’ve been on</h2>
          <span className="status">{done.length ? `${done.length} so far` : ''}</span>
        </div>
        <ul className="hist">
          {done.length ? (
            done.map((x) => (
              <li key={x.id}>
                <time dateTime={x.done_at ?? undefined}>{x.done_at ? fmt.format(new Date(x.done_at)) : ''}</time>
                <span>
                  {x.title} <span className="c">· {categoryName(x.cat)}</span>
                </span>
                <button className="btn-ghost" onClick={() => onRedo(x.id)}>
                  Do again
                </button>
              </li>
            ))
          ) : (
            <li className="hist-empty">When you mark a date as done it lands here, so you can look back on them.</li>
          )}
        </ul>
      </div>
    </section>
  );
}
