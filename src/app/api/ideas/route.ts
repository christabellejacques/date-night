// GET  /api/ideas         → { ideas, features }
// POST /api/ideas {idea}  → { idea }
import { withAuth } from '@/lib/server/auth';
import { claudeConfigured } from '@/lib/server/claude';
import { createIdea, listIdeas } from '@/lib/server/db';
import { json, readJson } from '@/lib/server/http';
import { findStockPhoto, stockPhotosConfigured } from '@/lib/server/photos';
import type { Features } from '@/lib/types';
import { IdeaCreate } from '@/lib/validation';

export const GET = withAuth(async () => {
  const features: Features = { claude: claudeConfigured(), photos: stockPhotosConfigured() };
  return json({ ideas: await listIdeas(), features });
});

export const POST = withAuth(async (request) => {
  const body = await readJson(request);
  const row = IdeaCreate.parse(body);
  // Give new ideas a picture straight away when stock photos are set up,
  // unless the browser is about to upload its own (autoPhoto: false).
  const autoPhoto = (body as { autoPhoto?: unknown })?.autoPhoto !== false;
  if (autoPhoto && !row.photo && !row.thumb) Object.assign(row, await findStockPhoto(row));
  return json({ idea: await createIdea(row) }, 201);
});
