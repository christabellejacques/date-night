// POST /api/couple/join { code, displayName } → Account. Joins your partner's list.
import { accountFor } from '@/lib/server/account';
import { withUser } from '@/lib/server/auth';
import { getCoupleByCode, getMember, joinCouple } from '@/lib/server/db';
import { HttpError, json, readJson } from '@/lib/server/http';
import { JoinCoupleBody } from '@/lib/validation';

export const POST = withUser(async (request, _ctx, user) => {
  const { code, displayName } = JoinCoupleBody.parse(await readJson(request));
  const couple = await getCoupleByCode(code);
  if (!couple) {
    await new Promise((r) => setTimeout(r, 400)); // slow down guessing
    throw new HttpError(404, 'That invite code doesn’t match a list. Check it with your partner.');
  }
  const current = await getMember(user.id);
  if (current && current.couple_id !== couple.id) throw new HttpError(409, 'You’re already in a different list');
  await joinCouple(user.id, displayName, couple);
  return json(await accountFor(user));
});
