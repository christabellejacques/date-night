'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/client/api';
import { signInWithProvider, type OAuthProvider } from '@/lib/supabase/browser';

const LABELS: Record<OAuthProvider, string> = { google: 'Google', apple: 'Apple', facebook: 'Facebook' };

const ICONS: Record<OAuthProvider, React.ReactNode> = {
  google: (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"
      />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
    </svg>
  ),
  apple: (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="currentColor"
        d="M16.4 12.7c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2.1-.9-3.4-.9-1.7 0-3.4 1-4.3 2.6-1.8 3.2-.5 8 1.3 10.6.9 1.3 1.9 2.7 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.6 1-1.5 1.4-2.9 1.4-3-.1 0-2.6-1-2.6-4.3zM13.9 5c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3-1.5z"
      />
    </svg>
  ),
  facebook: (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="#1877F2"
        d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"
      />
    </svg>
  ),
};

/** "Continue with Google / Apple / Facebook", showing only the ones switched on in Supabase. */
export function SocialButtons({ next = '/', onError }: { next?: string; onError: (message: string) => void }) {
  const [enabled, setEnabled] = useState<OAuthProvider[] | null>(null);
  const [busy, setBusy] = useState<OAuthProvider | null>(null);

  useEffect(() => {
    let alive = true;
    api.providers().then(
      (p) => alive && setEnabled((['google', 'apple', 'facebook'] as const).filter((k) => p[k])),
      () => alive && setEnabled([]),
    );
    return () => {
      alive = false;
    };
  }, []);

  if (!enabled?.length) return null;

  async function go(provider: OAuthProvider) {
    setBusy(provider);
    try {
      await signInWithProvider(provider, next);
    } catch (e) {
      setBusy(null);
      onError(e instanceof Error ? e.message : 'Couldn’t start sign-in');
    }
  }

  return (
    <>
      <div className="social">
        {enabled.map((p) => (
          <button key={p} type="button" className={`social-btn social-${p}`} onClick={() => go(p)} disabled={!!busy}>
            {ICONS[p]}
            {busy === p ? 'Opening…' : `Continue with ${LABELS[p]}`}
          </button>
        ))}
      </div>
      <p className="or">
        <span>or with your email</span>
      </p>
    </>
  );
}
