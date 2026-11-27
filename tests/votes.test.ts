import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as createIdea } from '@/app/api/ideas/route';
import { DELETE as clearVotes, GET as getVotes, POST as vote } from '@/app/api/votes/route';
import { resetDbClient } from '@/lib/server/db';
import type { Idea, Votes } from '@/lib/types';
import { installFakes } from './fakes';
import { ALEX, OTHER, SAM, as, noCtx, req, stubEnv } from './helpers';
import { setUpCouple } from './setup-couple';

vi.mock('@/lib/server/session', async () => {
  const h = await import('./helpers');
  return { getUserFromRequest: async () => h.signedIn.user };
});

let ideas: Idea[];
beforeEach(async () => {
  stubEnv();
  resetDbClient();
  installFakes();
  await setUpCouple(ALEX, SAM);
  as(ALEX);
  ideas = [];
  for (const title of ['Omakase', 'Pottery', 'Seaside']) {
    ideas.push((await (await createIdea(req('/api/ideas', { method: 'POST', body: { title } }), noCtx)).json()).idea);
  }
});

const cast = async (ideaId: string, yes: boolean) =>
  (await (await vote(req('/api/votes', { method: 'POST', body: { idea_id: ideaId, yes } }), noCtx)).json()) as {
    match: boolean;
    votes: Votes;
  };
const summary = async () => (await (await getVotes(req('/api/votes'), noCtx)).json()) as Votes;

describe('Both say yes', () => {
  it('only reveals ideas you both said yes to', async () => {
    as(ALEX);
    expect((await cast(ideas[0].id, true)).match).toBe(false);
    await cast(ideas[1].id, true);
    await cast(ideas[2].id, false);

    as(SAM);
    const samView = await summary();
    expect(samView).toEqual({ mine: {}, matches: [], partnerVoted: 3 }); // knows Alex answered 3, not how

    expect((await cast(ideas[0].id, true)).match).toBe(true);
    expect((await cast(ideas[1].id, false)).match).toBe(false);
    expect((await cast(ideas[2].id, true)).match).toBe(false);

    const after = await summary();
    expect(after.matches).toEqual([ideas[0].id]);
    expect(after.mine).toEqual({ [ideas[0].id]: true, [ideas[1].id]: false, [ideas[2].id]: true });

    as(ALEX);
    expect((await summary()).matches).toEqual([ideas[0].id]);
  });

  it('lets you change your answer', async () => {
    await cast(ideas[0].id, false);
    await cast(ideas[0].id, true);
    expect((await summary()).mine[ideas[0].id]).toBe(true);
  });

  it('can start again', async () => {
    await cast(ideas[0].id, true);
    as(SAM);
    await cast(ideas[0].id, true);
    as(ALEX);
    const cleared = (await (await clearVotes(req('/api/votes', { method: 'DELETE' }), noCtx)).json()) as Votes;
    expect(cleared).toEqual({ mine: {}, matches: [], partnerVoted: 1 });
  });

  it('won’t accept votes on another couple’s ideas', async () => {
    await setUpCouple(OTHER);
    as(OTHER);
    const res = await vote(req('/api/votes', { method: 'POST', body: { idea_id: ideas[0].id, yes: true } }), noCtx);
    expect(res.status).toBe(404);
  });
});
