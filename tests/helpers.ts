// Shared test helpers: pretend someone is signed in, and build requests.
import { NextRequest } from 'next/server';
import { vi } from 'vitest';
import type { AuthUser } from '@/lib/server/session';

/**
 * Who the API thinks is signed in. Set to null to be signed out.
 * Each test file mocks '@/lib/server/session' to read from this.
 */
export const signedIn: { user: AuthUser | null } = { user: null };

export const ALEX: AuthUser = { id: '11111111-1111-4111-8111-111111111111', email: 'alex@example.com', name: 'Alex' };
export const SAM: AuthUser = { id: '22222222-2222-4222-8222-222222222222', email: 'sam@example.com', name: 'Sam' };
export const OTHER: AuthUser = { id: '33333333-3333-4333-8333-333333333333', email: 'jo@example.com', name: 'Jo' };

export function as(user: AuthUser | null) {
  signedIn.user = user;
}

export function req(path: string, { method = 'GET', body }: { method?: string; body?: unknown } = {}) {
  const isForm = body instanceof FormData;
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers: body === undefined || isForm ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
}

export const noCtx = { params: Promise.resolve({}) };
export const idCtx = (id: string) => ({ params: Promise.resolve({ id }) });
export const codeCtx = (code: string) => ({ params: Promise.resolve({ code }) });

export function stubEnv(extra: Record<string, string> = {}) {
  vi.stubEnv('SUPABASE_URL', 'https://fake.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://fake.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_fake');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'sb_secret_fake');
  vi.stubEnv('ANTHROPIC_API_KEY', 'fake-anthropic-key');
  vi.stubEnv('PEXELS_API_KEY', '');
  for (const [k, v] of Object.entries(extra)) vi.stubEnv(k, v);
}
