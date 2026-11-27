// POST /api/import { url } → { idea, duplicate? }
// Reads a TikTok (or any) link, turns it into a categorised date idea and saves it.
import { withAuth } from '@/lib/server/auth';
import { createIdea, findDuplicate } from '@/lib/server/db';
import { HttpError, json, readJson } from '@/lib/server/http';
import { classifyLink } from '@/lib/server/ideas-ai';
import { getLinkMeta } from '@/lib/server/link-meta';
import { extractUrl, titleFromCaption } from '@/lib/text';
import { IdeaCreate, ImportBody } from '@/lib/validation';

export const maxDuration = 30;

export const POST = withAuth(async (request) => {
  const { url: raw } = ImportBody.parse(await readJson(request));
  const url = extractUrl(raw);
  if (!url) throw new HttpError(400, "That doesn't look like a link");

  const meta = await getLinkMeta(url);

  const dup = await findDuplicate(meta.videoId, meta.url);
  if (dup) return json({ idea: dup, duplicate: true });

  const guess = await classifyLink(meta);
  const row = IdeaCreate.parse({
    ...guess,
    title: guess.title || titleFromCaption(meta.caption, meta.author),
    url: meta.url,
    source: meta.source,
    thumb: meta.thumb,
    author: meta.author,
    video_id: meta.videoId,
  });
  return json({ idea: await createIdea(row) }, 201);
});
