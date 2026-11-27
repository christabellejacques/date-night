import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as setPhoto } from '@/app/api/ideas/[id]/photo/route';
import { GET as listIdeas, POST as createIdea } from '@/app/api/ideas/route';
import { POST as importLink } from '@/app/api/import/route';
import { SESSION_COOKIE, sessionToken } from '@/lib/server/auth';
import { resetDbClient } from '@/lib/server/db';
import { photoQuery } from '@/lib/server/photos';
import { imageOf, type Idea } from '@/lib/types';
import { installFakes } from './fakes';

let fakes: ReturnType<typeof installFakes>;
const cookie = () => `${SESSION_COOKIE}=${sessionToken()}`;
const noCtx = { params: Promise.resolve({}) };
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const jsonReq = (path: string, body: unknown) =>
  new NextRequest(`http://localhost${path}`, {
    method: 'POST',
    headers: { cookie: cookie(), 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  vi.stubEnv('APP_PASSCODE', 'pw');
  vi.stubEnv('SUPABASE_URL', 'https://fake.supabase.co');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'k');
  vi.stubEnv('ANTHROPIC_API_KEY', '');
  vi.stubEnv('PEXELS_API_KEY', 'pexels-key');
  resetDbClient();
  fakes = installFakes();
});

async function newIdea(body: Record<string, unknown> = { title: 'Pasta night', cat: 'home' }): Promise<Idea> {
  vi.stubEnv('PEXELS_API_KEY', '');
  const res = await createIdea(jsonReq('/api/ideas', body), noCtx);
  vi.stubEnv('PEXELS_API_KEY', 'pexels-key');
  return (await res.json()).idea;
}

describe('photoQuery', () => {
  it('keeps the meaningful words', () => {
    expect(photoQuery('Omakase at Dinings, Marylebone')).toBe('omakase dinings marylebone');
    expect(photoQuery('Try a tasting menu somewhere new', 'Soho')).toBe('tasting menu soho');
  });
});

describe('imageOf', () => {
  it('prefers our photo, then the thumbnail, and ignores non-https links', () => {
    expect(imageOf({ photo: 'https://a/p.jpg', thumb: 'https://a/t.jpg' })).toBe('https://a/p.jpg');
    expect(imageOf({ photo: null, thumb: 'https://a/t.jpg' })).toBe('https://a/t.jpg');
    expect(imageOf({ photo: 'javascript:x', thumb: null })).toBeNull();
  });
});

describe('features', () => {
  it('reports which optional keys are set', async () => {
    const res = await listIdeas(
      new NextRequest('http://localhost/api/ideas', { headers: { cookie: cookie() } }),
      noCtx,
    );
    expect((await res.json()).features).toEqual({ claude: false, photos: true });
  });
});

describe('automatic photos', () => {
  it('gives a new idea a stock photo with credit', async () => {
    const res = await createIdea(
      jsonReq('/api/ideas', { title: 'Omakase at Dinings', location: 'Marylebone', cat: 'restaurants' }),
      noCtx,
    );
    const { idea } = (await res.json()) as { idea: Idea };
    expect(fakes.calls.pexels[0]).toBe('omakase dinings marylebone');
    expect(idea.photo).toMatch(/^https:\/\/images\.pexels\.com\//);
    expect(idea).toMatchObject({ photo_credit: 'Ana Lens', photo_credit_url: 'https://www.pexels.com/photo/1/' });
  });
  it('falls back to the category when the name finds nothing', async () => {
    await createIdea(jsonReq('/api/ideas', { title: 'nothingmatches', cat: 'travel' }), noCtx);
    expect(fakes.calls.pexels).toEqual(['nothingmatches', 'travel city break']);
  });
  it('still saves the idea without a Pexels key', async () => {
    vi.stubEnv('PEXELS_API_KEY', '');
    const res = await createIdea(jsonReq('/api/ideas', { title: 'Picnic' }), noCtx);
    expect(res.status).toBe(201);
    expect((await res.json()).idea.photo).toBeNull();
    expect(fakes.calls.pexels).toHaveLength(0);
  });
  it('keeps a permanent copy of a TikTok thumbnail when importing', async () => {
    const res = await importLink(jsonReq('/api/import', { url: 'https://vm.tiktok.com/ZNabc123/' }), noCtx);
    const { idea } = (await res.json()) as { idea: Idea };
    expect(fakes.calls.uploads).toHaveLength(1);
    expect(fakes.calls.uploads[0].path).toMatch(/^\d{4}-\d{2}\/[0-9a-f-]+\.jpg$/);
    expect(idea.photo).toMatch(/^https:\/\/fake\.supabase\.co\/storage\/v1\/object\/public\/photos\/.+\.jpg$/);
    expect(idea.thumb).toBe('https://p16.tiktokcdn.com/thumb.jpg');
    expect(fakes.calls.pexels).toHaveLength(0);
  });
});

describe('POST /api/ideas/:id/photo', () => {
  it('uploads your own photo', async () => {
    const idea = await newIdea();
    const form = new FormData();
    form.append('file', new File([new Uint8Array([0xff, 0xd8, 0xff])], 'me.jpg', { type: 'image/jpeg' }));
    const res = await setPhoto(
      new NextRequest(`http://localhost/api/ideas/${idea.id}/photo`, {
        method: 'POST',
        headers: { cookie: cookie() },
        body: form,
      }),
      ctx(idea.id),
    );
    expect(res.status).toBe(200);
    const saved = (await res.json()).idea as Idea;
    expect(saved.photo).toContain('/storage/v1/object/public/photos/');
    expect(saved.photo_credit).toBeNull();
  });
  it('rejects files that are not images', async () => {
    const idea = await newIdea();
    const form = new FormData();
    form.append('file', new File(['hello'], 'notes.txt', { type: 'text/plain' }));
    const res = await setPhoto(
      new NextRequest(`http://localhost/api/ideas/${idea.id}/photo`, {
        method: 'POST',
        headers: { cookie: cookie() },
        body: form,
      }),
      ctx(idea.id),
    );
    expect(res.status).toBe(400);
    expect(fakes.calls.uploads).toHaveLength(0);
  });
  it('copies a pasted image link', async () => {
    const idea = await newIdea();
    const res = await setPhoto(
      jsonReq(`/api/ideas/${idea.id}/photo`, { url: 'https://images.example.com/view.jpg' }),
      ctx(idea.id),
    );
    expect(res.status).toBe(200);
    expect((await res.json()).idea.photo).toContain('/photos/');
  });
  it('explains when a pasted link is not an image', async () => {
    const idea = await newIdea();
    const res = await setPhoto(
      jsonReq(`/api/ideas/${idea.id}/photo`, { url: 'https://notanimage.example.com/page' }),
      ctx(idea.id),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/image address/);
  });
  it('finds a photo on request, and removes it', async () => {
    const idea = await newIdea({ title: 'Kew Gardens at night', cat: 'outdoors' });
    const found = await setPhoto(jsonReq(`/api/ideas/${idea.id}/photo`, { auto: true }), ctx(idea.id));
    expect((await found.json()).idea.photo_credit).toBe('Ana Lens');
    const removed = await setPhoto(jsonReq(`/api/ideas/${idea.id}/photo`, { remove: true }), ctx(idea.id));
    expect((await removed.json()).idea).toMatchObject({ photo: null, photo_credit: null });
  });
  it('needs a session', async () => {
    const idea = await newIdea();
    const res = await setPhoto(
      new NextRequest(`http://localhost/api/ideas/${idea.id}/photo`, {
        method: 'POST',
        body: JSON.stringify({ auto: true }),
      }),
      ctx(idea.id),
    );
    expect(res.status).toBe(401);
  });
});
