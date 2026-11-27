// GET  /api/ideas         → { ideas, features, votes, account }
// POST /api/ideas {idea}  → { idea }
import { withCouple } from '@/lib/server/auth';
import { claudeConfigured } from '@/lib/server/claude';
import { createIdea, getCouple, listIdeas, listMembers, voteSummary } from '@/lib/server/db';
import { json, readJson } from '@/lib/server/http';
import { findStockPhoto, stockPhotosConfigured } from '@/lib/server/photos';
import type { Account, Features } from '@/lib/types';
import { IdeaCreate } from '@/lib/validation';

export const GET = withCouple(async (_request, _ctx, { user, coupleId }) => {
  const [ideas, votes, couple, members] = await Promise.all([
    listIdeas(coupleId),
    voteSummary(coupleId, user.id),
    getCouple(coupleId),
    listMembers(coupleId),
  ]);
  const features: Features = { claude: claudeConfigured(), photos: stockPhotosConfigured() };
  const account: Account = {
    user: { id: user.id, email: user.email, name: user.name },
    couple: { id: couple.id, name: couple.name, invite_code: couple.invite_code },
    members: members.map((m) => ({ user_id: m.user_id, display_name: m.display_name, you: m.user_id === user.id })),
  };
  return json({ ideas, features, votes, account });
});

export const POST = withCouple(async (request, _ctx, { user, coupleId }) => {
  const body = await readJson(request);
  const row = IdeaCreate.parse(body);
  // Give new ideas a picture straight away when stock photos are set up,
  // unless the browser is about to upload its own (autoPhoto: false).
  const autoPhoto = (body as { autoPhoto?: unknown })?.autoPhoto !== false;
  if (autoPhoto && !row.photo && !row.thumb) Object.assign(row, await findStockPhoto(row));
  return json({ idea: await createIdea(coupleId, user.id, row) }, 201);
});
