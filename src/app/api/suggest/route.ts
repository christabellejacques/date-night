// POST /api/suggest { prompt, existing } → { ideas: Suggestion[] }
import { withCouple } from '@/lib/server/auth';
import { json, readJson } from '@/lib/server/http';
import { suggestIdeas } from '@/lib/server/ideas-ai';
import { SuggestBody } from '@/lib/validation';

export const maxDuration = 30;

export const POST = withCouple(async (request) => {
  const { prompt, existing } = SuggestBody.parse(await readJson(request));
  return json({ ideas: await suggestIdeas(prompt, existing) });
});
