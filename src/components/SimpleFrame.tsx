import Link from 'next/link';
import type { ReactNode } from 'react';

/** The plain header + centred column used by the welcome, invite and account pages. */
export function SimpleFrame({ children, back = true }: { children: ReactNode; back?: boolean }) {
  return (
    <>
      <header className="masthead">
        <Link className="wordmark" href="/">
          Our Date Nights
        </Link>
        {back && (
          <Link className="text-btn on-dark" href="/">
            Back to our ideas
          </Link>
        )}
      </header>
      <main className="simple">{children}</main>
    </>
  );
}
