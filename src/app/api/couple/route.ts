// POST /api/couple { displayName, name } → Account. Starts a new shared list.
import { accountFor } from '@/lib/server/account';
import { withUser } from '@/lib/server/auth';
import { createCouple, getMember } from '@/lib/server/db';
import { HttpError, json, readJson } from '@/lib/server/http';
import { CreateCoupleBody } from '@/lib/validation';

export const POST = withUser(async (request, _ctx, user) => {
  const { displayName, name } = CreateCoupleBody.parse(await readJson(request));
  if (await getMember(user.id)) throw new HttpError(409, 'You’re already in a list');
  await createCouple(user.id, displayName, name);
  return json(await accountFor(user), 201);
});
