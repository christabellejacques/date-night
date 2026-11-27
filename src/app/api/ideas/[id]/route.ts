// PATCH  /api/ideas/:id {changes} → { idea }
// DELETE /api/ideas/:id           → { ok: true }
import { z } from 'zod';
import { withAuth } from '@/lib/server/auth';
import { deleteIdea, updateIdea } from '@/lib/server/db';
import { json, readJson } from '@/lib/server/http';
import { IdeaPatch } from '@/lib/validation';

type Ctx = RouteContext<'/api/ideas/[id]'>;
const Id = z.uuid('Invalid id');

export const PATCH = withAuth<Ctx>(async (request, ctx) => {
  const id = Id.parse((await ctx.params).id);
  const changes = IdeaPatch.parse(await readJson(request));
  return json({ idea: await updateIdea(id, changes) });
});

export const DELETE = withAuth<Ctx>(async (_request, ctx) => {
  const id = Id.parse((await ctx.params).id);
  await deleteIdea(id);
  return json({ ok: true });
});
