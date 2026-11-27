'use client';

import { useEffect } from 'react';

/** Registers the minimal service worker that makes the site installable (and a share target on Android). */
export function ServiceWorker() {
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);
  return null;
}
