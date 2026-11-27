import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as newInvite } from '@/app/api/couple/invite/route';
import { POST as joinCouple } from '@/app/api/couple/join/route';
import { POST as createCouple } from '@/app/api/couple/route';
import { GET as listIdeas } from '@/app/api/ideas/route';
import { GET as invitePreview } from '@/app/api/invite/[code]/route';
import { GET as me, PATCH as rename } from '@/app/api/me/route';
import { resetDbClient } from '@/lib/server/db';
import type { Account } from '@/lib/types';
import { installFakes } from './fakes';
import { ALEX, OTHER, SAM, as, codeCtx, noCtx, req, stubEnv } from './helpers';
import { setUpCouple } from './setup-couple';

vi.mock('@/lib/server/session', async () => {
  const h = await import('./helpers');
  return { getUserFromRequest: async () => h.signedIn.user };
});

let fakes: ReturnType<typeof installFakes>;
beforeEach(() => {
  stubEnv();
  resetDbClient();
  fakes = installFakes();
});

describe('starting a list', () => {
  it('shows a new account with no list yet', async () => {
    as(ALEX);
    const account = (await (await me(req('/api/me'), noCtx)).json()) as Account;
    expect(account).toEqual({ user: { id: ALEX.id, email: ALEX.email, name: 'Alex' }, couple: null, members: [] });
  });

  it('creates a list with an invite code, and adopts ideas from before accounts', async () => {
    fakes.tables.ideas.push({ id: crypto.randomUUID(), title: 'Old idea', couple_id: null, created_at: '2026-11-01' });
    as(ALEX);
    const res = await createCouple(
      req('/api/couple', { method: 'POST', body: { displayName: ' Alex ', name: '' } }),
      noCtx,
    );
    expect(res.status).toBe(201);
    const account = (await res.json()) as Account;
    expect(account.couple?.name).toBe('Our Date Nights');
    expect(account.couple?.invite_code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    expect(account.members).toEqual([{ user_id: ALEX.id, display_name: 'Alex', you: true }]);
    expect(fakes.tables.ideas[0].couple_id).toBe(account.couple?.id);

    const list = await (await listIdeas(req('/api/ideas'), noCtx)).json();
    expect(list.ideas.map((i: { title: string }) => i.title)).toEqual(['Old idea']);
  });

  it('won’t create a second list for the same person', async () => {
    await setUpCouple(ALEX);
    const again = await createCouple(req('/api/couple', { method: 'POST', body: { displayName: 'Alex' } }), noCtx);
    expect(again.status).toBe(409);
  });

  it('needs a first name', async () => {
    as(ALEX);
    const res = await createCouple(req('/api/couple', { method: 'POST', body: { displayName: '  ' } }), noCtx);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/first name/);
  });
});

describe('joining with an invite', () => {
  it('previews who invited you, then joins', async () => {
    const { couple } = await setUpCouple(ALEX);
    as(SAM);
    const preview = await (
      await invitePreview(req(`/api/invite/${couple!.invite_code}`), codeCtx(couple!.invite_code))
    ).json();
    expect(preview).toEqual({ name: 'Our Date Nights', members: ['Alex'], full: false });

    const joined = await joinCouple(
      req('/api/couple/join', {
        method: 'POST',
        body: { code: couple!.invite_code.toLowerCase(), displayName: 'Sam' },
      }),
      noCtx,
    );
    expect(joined.status).toBe(200);
    const account = (await joined.json()) as Account;
    expect(account.members.map((m) => [m.display_name, m.you])).toEqual([
      ['Alex', false],
      ['Sam', true],
    ]);
  });

  it('stops a third person joining', async () => {
    const { couple } = await setUpCouple(ALEX, SAM);
    as(OTHER);
    const res = await joinCouple(
      req('/api/couple/join', { method: 'POST', body: { code: couple!.invite_code, displayName: 'Jo' } }),
      noCtx,
    );
    expect(res.status).toBe(409);
  });

  it('explains a wrong code', async () => {
    as(SAM);
    const res = await joinCouple(
      req('/api/couple/join', { method: 'POST', body: { code: 'ZZZZZZZZ', displayName: 'Sam' } }),
      noCtx,
    );
    expect(res.status).toBe(404);
    expect((await res.json()).error).toMatch(/doesn’t match/);
  });

  it('can replace the invite link so the old one stops working', async () => {
    const { couple } = await setUpCouple(ALEX);
    const fresh = (await (await newInvite(req('/api/couple/invite', { method: 'POST' }), noCtx)).json()) as Account;
    expect(fresh.couple!.invite_code).not.toBe(couple!.invite_code);
    as(SAM);
    const old = await invitePreview(req(`/api/invite/${couple!.invite_code}`), codeCtx(couple!.invite_code));
    expect(old.status).toBe(404);
  });

  it('requires being logged in to see an invite', async () => {
    const { couple } = await setUpCouple(ALEX);
    as(null);
    expect((await invitePreview(req('/api/invite/x'), codeCtx(couple!.invite_code))).status).toBe(401);
  });
});

describe('your name', () => {
  it('can be changed', async () => {
    await setUpCouple(ALEX);
    const res = await rename(req('/api/me', { method: 'PATCH', body: { displayName: 'Lex' } }), noCtx);
    expect(((await res.json()) as Account).user.name).toBe('Lex');
  });
});
