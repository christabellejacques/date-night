// Runs before every page request (Next.js 16 renamed middleware to "proxy").
// 1. Refreshes the Supabase login session so you stay logged in.
// 2. Sends logged-out visitors to /login, and logged-in visitors away from /login and /register.
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { safeNext } from '@/lib/safe-next';
import { publishableKey, supabaseUrl } from '@/lib/supabase/config';

const PUBLIC_PAGES = ['/login', '/register', '/forgot-password', '/auth'];
const SIGNED_OUT_ONLY = ['/login', '/register', '/forgot-password'];
const startsWithAny = (path: string, list: string[]) => list.some((p) => path === p || path.startsWith(`${p}/`));

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = supabaseUrl();
  const key = publishableKey();
  if (!url || !key) return response; // the page explains what to set

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // Don't put code between createServerClient and getClaims (Supabase's guidance).
  const { data } = await supabase.auth.getClaims();
  const signedIn = !!data?.claims?.sub;
  const path = request.nextUrl.pathname;

  if (path.startsWith('/api/')) return response;

  const redirect = (to: string) => {
    const r = NextResponse.redirect(new URL(to, request.url));
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };

  if (!signedIn && !startsWithAny(path, PUBLIC_PAGES)) {
    const next = path + request.nextUrl.search;
    return redirect(next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`);
  }
  if (signedIn && startsWithAny(path, SIGNED_OUT_ONLY)) {
    return redirect(safeNext(request.nextUrl.searchParams.get('next')));
  }
  return response;
}

export const config = {
  matcher: [
    // Everything except static files, images and app icons.
    '/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
