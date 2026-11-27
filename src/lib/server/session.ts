import 'server-only';
import { createServerClient } from '@supabase/ssr';
import type { NextRequest } from 'next/server';
import { publishableKey, supabaseUrl } from '@/lib/supabase/config';
import { ConfigError } from './http';

export interface AuthUser {
  id: string;
  email: string | null;
  /** Name from sign-up, or from Google/Apple/Facebook. */
  name: string;
}

/**
 * Who is signed in, from the session cookie. getClaims() checks the token's signature,
 * so this can be trusted. Session refresh itself happens in proxy.ts.
 */
export async function getUserFromRequest(request: NextRequest): Promise<AuthUser | null> {
  const url = supabaseUrl();
  const key = publishableKey();
  if (!url || !key) {
    throw new ConfigError(
      'NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set on the server',
    );
  }
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: () => {}, // read-only here; proxy.ts writes refreshed cookies
    },
  });
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;
  const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const name = [meta.display_name, meta.full_name, meta.name].find((v) => typeof v === 'string' && v.trim());
  return {
    id: claims.sub,
    email: typeof claims.email === 'string' ? claims.email : null,
    name: typeof name === 'string' ? name.trim().split(/\s+/)[0].slice(0, 40) : '',
  };
}
