// PATCH  /api/ideas/:id {changes} → { idea }
// DELETE /api/ideas/:id           → { ok: true }
import { z } from 'zod';
import { withCouple } from '@/lib/server/auth';
import { deleteIdea, updateIdea } from '@/lib/server/db';
import { json, readJson } from '@/lib/server/http';
import { IdeaPatch } from '@/lib/validation';

type Ctx = RouteContext<'/api/ideas/[id]'>;
const Id = z.uuid('Invalid id');

export const PATCH = withCouple<Ctx>(async (request, ctx, { coupleId }) => {
  const id = Id.parse((await ctx.params).id);
  const changes = IdeaPatch.parse(await readJson(request));
  return json({ idea: await updateIdea(coupleId, id, changes) });
});

export const DELETE = withCouple<Ctx>(async (_request, ctx, { coupleId }) => {
  const id = Id.parse((await ctx.params).id);
  await deleteIdea(coupleId, id);
  return json({ ok: true });
});
