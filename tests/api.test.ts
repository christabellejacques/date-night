import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DELETE as deleteIdea, PATCH as patchIdea } from '@/app/api/ideas/[id]/route';
import { GET as listIdeas, POST as createIdea } from '@/app/api/ideas/route';
import { POST as importLink } from '@/app/api/import/route';
import { POST as signIn } from '@/app/api/session/route';
import { POST as suggest } from '@/app/api/suggest/route';
import { SESSION_COOKIE, sessionToken } from '@/lib/server/auth';
import { resetDbClient } from '@/lib/server/db';
import type { Idea } from '@/lib/types';
import { TIKTOK_ID, installFakes } from './fakes';

let fakes: ReturnType<typeof installFakes>;

beforeEach(() => {
  vi.stubEnv('APP_PASSCODE', 'open-sesame');
  vi.stubEnv('SUPABASE_URL', 'https://fake.supabase.co');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'fake-service-key');
  vi.stubEnv('ANTHROPIC_API_KEY', 'fake-anthropic-key');
  resetDbClient();
  fakes = installFakes();
});

function req(
  path: string,
  { method = 'GET', body, auth = true }: { method?: string; body?: unknown; auth?: boolean } = {},
) {
  const headers = new Headers();
  if (auth) headers.set('cookie', `${SESSION_COOKIE}=${sessionToken()}`);
  if (body !== undefined) headers.set('content-type', 'application/json');
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const noCtx = { params: Promise.resolve({}) };
const idCtx = (id: string) => ({ params: Promise.resolve({ id }) });

describe('sign in', () => {
  it('sets an httpOnly session cookie for the right passcode', async () => {
    const res = await signIn(req('/api/session', { method: 'POST', body: { passcode: 'open-sesame' }, auth: false }));
    expect(res.status).toBe(200);
    const cookie = res.headers.get('set-cookie') ?? '';
    expect(cookie).toContain(`${SESSION_COOKIE}=${sessionToken()}`);
    expect(cookie.toLowerCase()).toContain('httponly');
  });
  it('rejects the wrong passcode', async () => {
    const res = await signIn(req('/api/session', { method: 'POST', body: { passcode: 'nope' }, auth: false }));
    expect(res.status).toBe(401);
    expect(res.headers.get('set-cookie')).toBeNull();
  });
  it('requires a session for the API', async () => {
    expect((await listIdeas(req('/api/ideas', { auth: false }), noCtx)).status).toBe(401);
    const forged = new NextRequest('http://localhost/api/ideas', { headers: { cookie: `${SESSION_COOKIE}=forged` } });
    expect((await listIdeas(forged, noCtx)).status).toBe(401);
  });
  it('explains a missing passcode setting', async () => {
    vi.stubEnv('APP_PASSCODE', '');
    const res = await signIn(req('/api/session', { method: 'POST', body: { passcode: 'x' }, auth: false }));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/APP_PASSCODE/);
  });
});

describe('ideas CRUD', () => {
  it('creates, lists, updates and deletes an idea', async () => {
    const created = await createIdea(
      req('/api/ideas', { method: 'POST', body: { title: 'Pottery class', cat: 'activities' } }),
      noCtx,
    );
    expect(created.status).toBe(201);
    const { idea } = (await created.json()) as { idea: Idea };
    expect(idea).toMatchObject({ title: 'Pottery class', cat: 'activities', cost: 2, fav: false });

    const list = (await (await listIdeas(req('/api/ideas'), noCtx)).json()) as { ideas: Idea[] };
    expect(list.ideas.map((i) => i.title)).toEqual(['Pottery class']);

    const patched = await patchIdea(
      req(`/api/ideas/${idea.id}`, { method: 'PATCH', body: { fav: true, cat: 'travel' } }),
      idCtx(idea.id),
    );
    expect(patched.status).toBe(200);
    expect((await patched.json()).idea).toMatchObject({ fav: true, cat: 'travel' });

    const deleted = await deleteIdea(req(`/api/ideas/${idea.id}`, { method: 'DELETE' }), idCtx(idea.id));
    expect(deleted.status).toBe(200);
    expect(fakes.rows).toHaveLength(0);
  });
  it('validates input', async () => {
    const noTitle = await createIdea(req('/api/ideas', { method: 'POST', body: { title: '' } }), noCtx);
    expect(noTitle.status).toBe(400);
    const badId = await patchIdea(req('/api/ideas/1', { method: 'PATCH', body: { fav: true } }), idCtx('1'));
    expect(badId.status).toBe(400);
    const id = crypto.randomUUID();
    const badPatch = await patchIdea(req(`/api/ideas/${id}`, { method: 'PATCH', body: { cost: 7 } }), idCtx(id));
    expect(badPatch.status).toBe(400);
    const notJson = new NextRequest('http://localhost/api/ideas', {
      method: 'POST',
      headers: { cookie: `${SESSION_COOKIE}=${sessionToken()}` },
      body: '{oops',
    });
    expect((await createIdea(notJson, noCtx)).status).toBe(400);
  });
  it('returns 404 when updating an idea that was deleted', async () => {
    const id = crypto.randomUUID();
    const res = await patchIdea(req(`/api/ideas/${id}`, { method: 'PATCH', body: { fav: true } }), idCtx(id));
    expect(res.status).toBe(404);
  });
});

describe('import a link', () => {
  it('turns a TikTok share into a categorised idea', async () => {
    const res = await importLink(
      req('/api/import', { method: 'POST', body: { url: 'Look! https://vm.tiktok.com/ZNabc123/' } }),
      noCtx,
    );
    expect(res.status).toBe(201);
    const { idea } = (await res.json()) as { idea: Idea };
    expect(idea).toMatchObject({
      title: 'Omakase in Marylebone',
      cat: 'restaurants',
      cost: 3,
      location: 'Marylebone, London',
      source: 'tiktok',
      author: 'londoneats',
      video_id: TIKTOK_ID,
      url: `https://www.tiktok.com/@londoneats/video/${TIKTOK_ID}`,
      thumb: 'https://p16.tiktokcdn.com/thumb.jpg',
    });
    expect(fakes.calls.claudePrompts[0]).toContain('hidden omakase in Marylebone');
  });
  it('spots the same video twice without asking Claude again', async () => {
    await importLink(req('/api/import', { method: 'POST', body: { url: 'https://vm.tiktok.com/ZNabc123/' } }), noCtx);
    const again = await importLink(
      req('/api/import', { method: 'POST', body: { url: 'https://vm.tiktok.com/ZNabc123/' } }),
      noCtx,
    );
    expect(again.status).toBe(200);
    expect((await again.json()).duplicate).toBe(true);
    expect(fakes.rows).toHaveLength(1);
    expect(fakes.calls.claude).toBe(1);
  });
  it('falls back to keywords when Claude replies with nonsense', async () => {
    fakes.setClaudeReply('Sorry, I cannot help with that.');
    const res = await importLink(
      req('/api/import', { method: 'POST', body: { url: 'https://vm.tiktok.com/ZNabc123/' } }),
      noCtx,
    );
    const { idea } = (await res.json()) as { idea: Idea };
    expect(idea.title).toBe('This hidden omakase in Marylebone is unreal');
    expect(idea.cat).toBe('restaurants');
  });
  it('works without a Claude key', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    const res = await importLink(
      req('/api/import', { method: 'POST', body: { url: 'https://blog.example.com/swims' } }),
      noCtx,
    );
    expect(res.status).toBe(201);
    const { idea } = (await res.json()) as { idea: Idea };
    expect(idea).toMatchObject({ source: 'web', thumb: 'https://blog.example.com/a.jpg', cat: 'activities' });
    expect(idea.title).toBe('Wild swimming spots near London');
    expect(fakes.calls.claude).toBe(0);
  });
  it('rejects non-links and private addresses', async () => {
    expect((await importLink(req('/api/import', { method: 'POST', body: { url: 'hello' } }), noCtx)).status).toBe(400);
    const priv = await importLink(
      req('/api/import', { method: 'POST', body: { url: 'http://169.254.169.254/latest' } }),
      noCtx,
    );
    expect(priv.status).toBe(400);
    expect(fakes.fetchMock).not.toHaveBeenCalled();
  });
});

describe('Ask Claude', () => {
  it('returns three validated suggestions', async () => {
    fakes.setClaudeReply(
      'Here you go: [{"title":"Candlelit fondue","cat":"home","cost":1,"note":"n"},{"title":"Kew at night","cat":"outdoors","cost":2},{"title":"Paris by Eurostar","cat":"travel","cost":3,"location":"Paris"},{"title":"Extra","cat":"home","cost":1}]',
    );
    const res = await suggest(
      req('/api/suggest', { method: 'POST', body: { prompt: 'romantic', existing: ['Picnic'] } }),
      noCtx,
    );
    expect(res.status).toBe(200);
    const { ideas } = await res.json();
    expect(ideas.map((i: Idea) => i.title)).toEqual(['Candlelit fondue', 'Kew at night', 'Paris by Eurostar']);
    expect(fakes.calls.claudePrompts[0]).toContain('Picnic');
  });
  it('says clearly when Claude is not configured', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    const res = await suggest(req('/api/suggest', { method: 'POST', body: { prompt: 'x' } }), noCtx);
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/ANTHROPIC_API_KEY/);
  });
});
