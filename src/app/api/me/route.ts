// GET   /api/me                 → Account (works before you've joined a list)
// PATCH /api/me { displayName } → Account
import { accountFor } from '@/lib/server/account';
import { withUser } from '@/lib/server/auth';
import { getMember, updateMemberName } from '@/lib/server/db';
import { HttpError, json, readJson } from '@/lib/server/http';
import { UpdateMeBody } from '@/lib/validation';

export const GET = withUser(async (_request, _ctx, user) => json(await accountFor(user)));

export const PATCH = withUser(async (request, _ctx, user) => {
  const { displayName } = UpdateMeBody.parse(await readJson(request));
  if (!(await getMember(user.id))) throw new HttpError(403, 'Create or join a list first');
  await updateMemberName(user.id, displayName);
  return json(await accountFor(user));
});
