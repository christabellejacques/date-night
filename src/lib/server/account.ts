import 'server-only';
import type { Account } from '@/lib/types';
import { getCouple, getMember, listMembers } from './db';
import type { AuthUser } from './session';

/** You, your list (if you're in one) and who's in it. */
export async function accountFor(user: AuthUser): Promise<Account> {
  const member = await getMember(user.id);
  const base = { id: user.id, email: user.email, name: member?.display_name || user.name };
  if (!member) return { user: base, couple: null, members: [] };
  const [couple, members] = await Promise.all([getCouple(member.couple_id), listMembers(member.couple_id)]);
  return {
    user: base,
    couple: { id: couple.id, name: couple.name, invite_code: couple.invite_code },
    members: members.map((m) => ({ user_id: m.user_id, display_name: m.display_name, you: m.user_id === user.id })),
  };
}
