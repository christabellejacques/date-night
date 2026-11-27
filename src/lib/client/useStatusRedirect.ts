'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import type { Status } from './useIdeas';

/** Sends you to /login when logged out, or /welcome when you're not in a list yet. */
export function useStatusRedirect(status: Status) {
  const router = useRouter();
  useEffect(() => {
    if (status === 'signed_out') router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
    if (status === 'no_couple') router.replace('/welcome');
  }, [status, router]);
}
