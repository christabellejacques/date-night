import { expect } from 'vitest';
import { POST as createCouple } from '@/app/api/couple/route';
import { POST as joinCouple } from '@/app/api/couple/join/route';
import type { Account } from '@/lib/types';
import type { AuthUser } from '@/lib/server/session';
import { as, noCtx, req } from './helpers';

/** Signs in as `first`, starts a list, and (optionally) has `second` join it. Returns the account. */
export async function setUpCouple(first: AuthUser, second?: AuthUser): Promise<Account> {
  as(first);
  const created = await createCouple(req('/api/couple', { method: 'POST', body: { displayName: first.name } }), noCtx);
  expect(created.status).toBe(201);
  let account = (await created.json()) as Account;
  if (second) {
    as(second);
    const joined = await joinCouple(
      req('/api/couple/join', {
        method: 'POST',
        body: { code: account.couple!.invite_code, displayName: second.name },
      }),
      noCtx,
    );
    expect(joined.status).toBe(200);
    account = await joined.json();
  }
  as(first);
  return account;
}
