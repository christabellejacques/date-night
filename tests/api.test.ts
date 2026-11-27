import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DELETE as deleteIdea, PATCH as patchIdea } from '@/app/api/ideas/[id]/route';
import { GET as listIdeas, POST as createIdea } from '@/app/api/ideas/route';
import { POST as importLink } from '@/app/api/import/route';
import { POST as suggest } from '@/app/api/suggest/route';
import { resetDbClient } from '@/lib/server/db';
import type { Idea } from '@/lib/types';
import { TIKTOK_ID, installFakes } from './fakes';
import { ALEX, OTHER, SAM, as, idCtx, noCtx, req, stubEnv } from './helpers';
import { setUpCouple } from './setup-couple';

vi.mock('@/lib/server/session', async () => {
  const h = await import('./helpers');
  return { getUserFromRequest: async () => h.signedIn.user };
});

let fakes: ReturnType<typeof installFakes>;

beforeEach(async () => {
  stubEnv();
  resetDbClient();
  fakes = installFakes();
  await setUpCouple(ALEX, SAM);
  as(ALEX);
});

async function add(body: Record<string, unknown>): Promise<Idea> {
  const res = await createIdea(req('/api/ideas', { method: 'POST', body }), noCtx);
  expect(res.status).toBe(201);
  return (await res.json()).idea;
}

describe('signing in', () => {
  it('rejects requests when logged out', async () => {
    as(null);
    const res = await listIdeas(req('/api/ideas'), noCtx);
    expect(res.status).toBe(401);
    expect((await res.json()).code).toBe('signed_out');
  });
  it('asks people without a list to create or join one', async () => {
    as(OTHER);
    const res = await listIdeas(req('/api/ideas'), noCtx);
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe('no_couple');
  });
});

describe('ideas', () => {
  it('creates, lists, updates and deletes, remembering who added it', async () => {
    const idea = await add({ title: 'Pottery class', cat: 'activities' });
    expect(idea).toMatchObject({ title: 'Pottery class', cat: 'activities', cost: 2, created_by: ALEX.id });

    as(SAM); // your partner sees it too
    const list = await (await listIdeas(req('/api/ideas'), noCtx)).json();
    expect(list.ideas.map((i: Idea) => i.title)).toEqual(['Pottery class']);
    expect(list.account.members.map((m: { display_name: string }) => m.display_name)).toEqual(['Alex', 'Sam']);

    const patched = await patchIdea(
      req(`/api/ideas/${idea.id}`, { method: 'PATCH', body: { fav: true, cat: 'travel' } }),
      idCtx(idea.id),
    );
    expect((await patched.json()).idea).toMatchObject({ fav: true, cat: 'travel' });

    const deleted = await deleteIdea(req(`/api/ideas/${idea.id}`, { method: 'DELETE' }), idCtx(idea.id));
    expect(deleted.status).toBe(200);
    expect(fakes.rows).toHaveLength(0);
  });

  it('keeps each couple’s ideas private', async () => {
    const idea = await add({ title: 'Secret supper club' });
    await setUpCouple(OTHER); // someone else's list
    as(OTHER);
    const list = await (await listIdeas(req('/api/ideas'), noCtx)).json();
    expect(list.ideas).toEqual([]);
    const sneaky = await patchIdea(
      req(`/api/ideas/${idea.id}`, { method: 'PATCH', body: { title: 'Hacked' } }),
      idCtx(idea.id),
    );
    expect(sneaky.status).toBe(404);
    await deleteIdea(req(`/api/ideas/${idea.id}`, { method: 'DELETE' }), idCtx(idea.id));
    expect(fakes.rows.find((r) => r.id === idea.id)?.title).toBe('Secret supper club');
  });

  it('saves a plan, and clears it', async () => {
    const idea = await add({ title: 'Omakase' });
    const at = '2026-12-05T19:30:00.000Z';
    const planned = await patchIdea(
      req(`/api/ideas/${idea.id}`, { method: 'PATCH', body: { planned_for: at, plan_note: 'Booked under Alex' } }),
      idCtx(idea.id),
    );
    expect((await planned.json()).idea).toMatchObject({ planned_for: at, plan_note: 'Booked under Alex' });
    const cleared = await patchIdea(
      req(`/api/ideas/${idea.id}`, { method: 'PATCH', body: { planned_for: null } }),
      idCtx(idea.id),
    );
    expect((await cleared.json()).idea.planned_for).toBeNull();
  });

  it('validates input', async () => {
    expect((await createIdea(req('/api/ideas', { method: 'POST', body: { title: '' } }), noCtx)).status).toBe(400);
    expect((await patchIdea(req('/api/ideas/1', { method: 'PATCH', body: { fav: true } }), idCtx('1'))).status).toBe(
      400,
    );
    const id = crypto.randomUUID();
    const bad = await patchIdea(
      req(`/api/ideas/${id}`, { method: 'PATCH', body: { planned_for: 'next tuesday' } }),
      idCtx(id),
    );
    expect(bad.status).toBe(400);
  });

  it('returns 404 for an idea that was deleted', async () => {
    const id = crypto.randomUUID();
    const res = await patchIdea(req(`/api/ideas/${id}`, { method: 'PATCH', body: { fav: true } }), idCtx(id));
    expect(res.status).toBe(404);
  });
});

describe('import a link', () => {
  it('turns a TikTok share into a categorised idea in your list', async () => {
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
      created_by: ALEX.id,
    });
    expect(idea.couple_id).toBeTruthy();
  });

  it('spots the same video twice in one list, but not across lists', async () => {
    await importLink(req('/api/import', { method: 'POST', body: { url: 'https://vm.tiktok.com/ZNabc123/' } }), noCtx);
    const again = await importLink(
      req('/api/import', { method: 'POST', body: { url: 'https://vm.tiktok.com/ZNabc123/' } }),
      noCtx,
    );
    expect((await again.json()).duplicate).toBe(true);
    await setUpCouple(OTHER);
    as(OTHER);
    const theirs = await importLink(
      req('/api/import', { method: 'POST', body: { url: 'https://vm.tiktok.com/ZNabc123/' } }),
      noCtx,
    );
    expect(theirs.status).toBe(201);
    expect(fakes.rows).toHaveLength(2);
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

  it('rejects non-links and private addresses', async () => {
    expect((await importLink(req('/api/import', { method: 'POST', body: { url: 'hello' } }), noCtx)).status).toBe(400);
    const before = fakes.fetchMock.mock.calls.length;
    const priv = await importLink(
      req('/api/import', { method: 'POST', body: { url: 'http://169.254.169.254/latest' } }),
      noCtx,
    );
    expect(priv.status).toBe(400);
    expect(fakes.fetchMock.mock.calls.slice(before).some(([u]) => String(u).includes('169.254'))).toBe(false);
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
    const { ideas } = await res.json();
    expect(ideas.map((i: Idea) => i.title)).toEqual(['Candlelit fondue', 'Kew at night', 'Paris by Eurostar']);
  });
  it('says clearly when Claude is not configured', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    const res = await suggest(req('/api/suggest', { method: 'POST', body: { prompt: 'x' } }), noCtx);
    expect(res.status).toBe(503);
  });
});
