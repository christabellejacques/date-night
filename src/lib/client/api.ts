// Typed browser client for the app's API routes.
import type { Account, Features, Idea, Suggestion, Votes } from '@/lib/types';
import type { IdeaCreateInput } from '@/lib/validation';

/** Not logged in (or the session expired): go to the login page. */
export class AuthError extends Error {}
/** Logged in, but not in a shared list yet: go to the welcome page. */
export class NoCoupleError extends Error {}

async function request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const isForm = init.body instanceof FormData;
  const res = await fetch(path, {
    method: init.method ?? 'GET',
    headers: init.body === undefined || isForm ? undefined : { 'content-type': 'application/json' },
    body: init.body === undefined ? undefined : isForm ? (init.body as FormData) : JSON.stringify(init.body),
    credentials: 'same-origin',
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
  if (res.status === 401) throw new AuthError(data.error ?? 'Please log in');
  if (res.status === 403 && data.code === 'no_couple')
    throw new NoCoupleError(data.error ?? 'Create or join a list first');
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data as T;
}

export type IdeaChanges = Partial<
  Pick<Idea, 'title' | 'cat' | 'cost' | 'note' | 'location' | 'fav' | 'done' | 'done_at' | 'planned_for' | 'plan_note'>
>;

export const api = {
  list: () => request<{ ideas: Idea[]; features: Features; votes: Votes; account: Account }>('/api/ideas'),
  me: () => request<Account>('/api/me'),
  rename: (displayName: string) => request<Account>('/api/me', { method: 'PATCH', body: { displayName } }),
  createCouple: (displayName: string, name: string) =>
    request<Account>('/api/couple', { method: 'POST', body: { displayName, name } }),
  joinCouple: (code: string, displayName: string) =>
    request<Account>('/api/couple/join', { method: 'POST', body: { code, displayName } }),
  newInvite: () => request<Account>('/api/couple/invite', { method: 'POST' }),
  invitePreview: (code: string) =>
    request<{ name: string; members: string[]; full: boolean }>(`/api/invite/${encodeURIComponent(code)}`),
  votes: () => request<Votes>('/api/votes'),
  vote: (ideaId: string, yes: boolean) =>
    request<{ match: boolean; votes: Votes }>('/api/votes', { method: 'POST', body: { idea_id: ideaId, yes } }),
  clearVotes: () => request<Votes>('/api/votes', { method: 'DELETE' }),
  providers: () =>
    request<{ google: boolean; apple: boolean; facebook: boolean; email: boolean }>('/api/auth/providers'),
  create: (idea: IdeaCreateInput & { autoPhoto?: boolean }) =>
    request<{ idea: Idea }>('/api/ideas', { method: 'POST', body: idea }).then((r) => r.idea),
  update: (id: string, changes: IdeaChanges) =>
    request<{ idea: Idea }>(`/api/ideas/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes }).then(
      (r) => r.idea,
    ),
  remove: (id: string) => request<{ ok: true }>(`/api/ideas/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  importLink: (url: string) =>
    request<{ idea: Idea; duplicate?: boolean }>('/api/import', { method: 'POST', body: { url } }),
  setPhoto: (id: string, input: PhotoInput) => {
    const path = `/api/ideas/${encodeURIComponent(id)}/photo`;
    if (input instanceof Blob) {
      const form = new FormData();
      form.append('file', input, 'photo.jpg');
      return request<{ idea: Idea }>(path, { method: 'POST', body: form }).then((r) => r.idea);
    }
    return request<{ idea: Idea }>(path, { method: 'POST', body: input }).then((r) => r.idea);
  },
  suggest: (prompt: string, existing: string[]) =>
    request<{ ideas: Suggestion[] }>('/api/suggest', { method: 'POST', body: { prompt, existing } }).then(
      (r) => r.ideas,
    ),
};

/** A photo to upload, a picture link to copy, a request to find one, or to remove it. */
export type PhotoInput = Blob | { url: string } | { auto: true } | { remove: true };

/**
 * Shrinks a photo before upload (max 1600px, JPEG), so phone photos upload quickly and stay under the size limit.
 * Returns the original file if the browser can't read it.
 */
export async function shrinkPhoto(file: File, max = 1600): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
    return blob ?? file;
  } catch {
    return file;
  }
}

export const errorMessage = (e: unknown): string => (e instanceof Error ? e.message : 'Something went wrong');
