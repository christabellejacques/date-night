// GET /api/invite/:code → { name, members: [first names], full } so the invite page can say who invited you.
import { z } from 'zod';
import { withUser } from '@/lib/server/auth';
import { MAX_MEMBERS, getCoupleByCode, listMembers } from '@/lib/server/db';
import { HttpError, json } from '@/lib/server/http';

type Ctx = RouteContext<'/api/invite/[code]'>;
const Code = z
  .string()
  .transform((s) => s.toUpperCase().replace(/[^A-Z0-9]/g, ''))
  .pipe(z.string().length(8, 'That invite link looks incomplete'));

export const GET = withUser<Ctx>(async (_request, ctx) => {
  const code = Code.parse((await ctx.params).code);
  const couple = await getCoupleByCode(code);
  if (!couple) throw new HttpError(404, 'That invite link doesn’t work any more. Ask your partner for a new one.');
  const members = await listMembers(couple.id);
  return json({
    name: couple.name,
    members: members.map((m) => m.display_name).filter(Boolean),
    full: members.length >= MAX_MEMBERS,
  });
});
