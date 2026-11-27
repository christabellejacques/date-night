// GET    /api/votes                 → Votes (yours, plus matches; never your partner's individual votes)
// POST   /api/votes { idea_id, yes } → { match, votes }
// DELETE /api/votes                 → Votes (clears your own votes so you can swipe again)
import { withCouple } from '@/lib/server/auth';
import { castVote, clearMyVotes, voteSummary } from '@/lib/server/db';
import { json, readJson } from '@/lib/server/http';
import { VoteBody } from '@/lib/validation';

export const GET = withCouple(async (_request, _ctx, { user, coupleId }) => json(await voteSummary(coupleId, user.id)));

export const POST = withCouple(async (request, _ctx, { user, coupleId }) => {
  const { idea_id, yes } = VoteBody.parse(await readJson(request));
  const match = await castVote(coupleId, user.id, idea_id, yes);
  return json({ match, votes: await voteSummary(coupleId, user.id) });
});

export const DELETE = withCouple(async (_request, _ctx, { user, coupleId }) => {
  await clearMyVotes(coupleId, user.id);
  return json(await voteSummary(coupleId, user.id));
});
