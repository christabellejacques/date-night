'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

/** Supabase client for the browser: used only for signing in, signing up and signing out. */
export function supabaseBrowser(): SupabaseClient {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) {
      throw new Error('NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set in .env.local');
    }
    client = createBrowserClient(url, key);
  }
  return client;
}

export type OAuthProvider = 'google' | 'apple' | 'facebook';

/** Starts "Continue with Google/Apple/Facebook". `next` is where to go afterwards. */
export async function signInWithProvider(provider: OAuthProvider, next = '/') {
  const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
  const { error } = await supabaseBrowser().auth.signInWithOAuth({ provider, options: { redirectTo } });
  if (error) throw error;
}
