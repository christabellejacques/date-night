// GET  /api/ideas         → { ideas }
// POST /api/ideas {idea}  → { idea }
import { withAuth } from '@/lib/server/auth';
import { createIdea, listIdeas } from '@/lib/server/db';
import { json, readJson } from '@/lib/server/http';
import { IdeaCreate } from '@/lib/validation';

export const GET = withAuth(async () => json({ ideas: await listIdeas() }));

export const POST = withAuth(async (request) => {
  const row = IdeaCreate.parse(await readJson(request));
  return json({ idea: await createIdea(row) }, 201);
});
