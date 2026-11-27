// POST /api/couple/invite → Account with a fresh invite code (the old link stops working).
import { accountFor } from '@/lib/server/account';
import { withCouple } from '@/lib/server/auth';
import { newCoupleInviteCode } from '@/lib/server/db';
import { json } from '@/lib/server/http';

export const POST = withCouple(async (_request, _ctx, { user, coupleId }) => {
  await newCoupleInviteCode(coupleId);
  return json(await accountFor(user));
});
