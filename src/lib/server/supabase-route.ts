import 'server-only';
import { createServerClient } from '@supabase/ssr';
import type { NextRequest, NextResponse } from 'next/server';
import { publishableKey, supabaseUrl } from '@/lib/supabase/config';
import { ConfigError } from './http';

/** A Supabase client that reads cookies from the request and writes new ones onto `response`. */
export function supabaseForRoute(request: NextRequest, response: NextResponse) {
  const url = supabaseUrl();
  const key = publishableKey();
  if (!url || !key)
    throw new ConfigError('NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set');
  return createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });
}
