// Typed browser client for the app's API routes.
import type { Idea, Suggestion } from '@/lib/types';
import type { IdeaCreateInput } from '@/lib/validation';

/** The session is missing or expired: show the passcode screen. */
export class AuthError extends Error {}

async function request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(path, {
    method: init.method ?? 'GET',
    headers: init.body === undefined ? undefined : { 'content-type': 'application/json' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    credentials: 'same-origin',
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (res.status === 401) throw new AuthError(data.error ?? 'Please sign in');
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data as T;
}

export type IdeaChanges = Partial<
  Pick<Idea, 'title' | 'cat' | 'cost' | 'note' | 'location' | 'fav' | 'done' | 'done_at'>
>;

export const api = {
  signIn: (passcode: string) => request<{ ok: true }>('/api/session', { method: 'POST', body: { passcode } }),
  signOut: () => request<{ ok: true }>('/api/session', { method: 'DELETE' }),
  list: () => request<{ ideas: Idea[] }>('/api/ideas').then((r) => r.ideas),
  create: (idea: IdeaCreateInput) =>
    request<{ idea: Idea }>('/api/ideas', { method: 'POST', body: idea }).then((r) => r.idea),
  update: (id: string, changes: IdeaChanges) =>
    request<{ idea: Idea }>(`/api/ideas/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes }).then(
      (r) => r.idea,
    ),
  remove: (id: string) => request<{ ok: true }>(`/api/ideas/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  importLink: (url: string) =>
    request<{ idea: Idea; duplicate?: boolean }>('/api/import', { method: 'POST', body: { url } }),
  suggest: (prompt: string, existing: string[]) =>
    request<{ ideas: Suggestion[] }>('/api/suggest', { method: 'POST', body: { prompt, existing } }).then(
      (r) => r.ideas,
    ),
};

export const errorMessage = (e: unknown): string => (e instanceof Error ? e.message : 'Something went wrong');
