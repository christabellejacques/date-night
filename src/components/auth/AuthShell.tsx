import Link from 'next/link';
import type { ReactNode } from 'react';

/** Two-panel layout for the login and sign-up pages: the brand on cherry, the form on blush. */
export function AuthShell({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="auth">
      <aside className="auth-brand">
        <Link href="/" className="wordmark">
          Our Date Nights
        </Link>
        <p className="auth-tagline">Every date idea you two have saved, in one place. Draw one, plan it, go.</p>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <h1>{title}</h1>
          {intro && <div className="auth-intro">{intro}</div>}
          {children}
        </div>
      </main>
    </div>
  );
}
