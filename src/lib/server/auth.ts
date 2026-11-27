import 'server-only';
import type { NextRequest } from 'next/server';
import { getMember, type Member } from './db';
import { errorResponse, json } from './http';
import { getUserFromRequest, type AuthUser } from './session';

/** A signed-in person who belongs to a shared list. */
export interface CoupleSession {
  user: AuthUser;
  member: Member;
  coupleId: string;
}

type Handler<C, S> = (request: NextRequest, ctx: C, session: S) => Promise<Response>;
type Route<C> = (request: NextRequest, ctx: C) => Promise<Response>;

/** Route for anyone signed in (e.g. creating or joining a list). */
export function withUser<C>(handler: Handler<C, AuthUser>): Route<C> {
  return async (request, ctx) => {
    try {
      const user = await getUserFromRequest(request);
      if (!user) return json({ error: 'Please log in', code: 'signed_out' }, 401);
      return await handler(request, ctx, user);
    } catch (e) {
      return errorResponse(e);
    }
  };
}

/** Route for someone signed in AND in a shared list. Everything they touch is limited to that list. */
export function withCouple<C>(handler: Handler<C, CoupleSession>): Route<C> {
  return withUser<C>(async (request, ctx, user) => {
    const member = await getMember(user.id);
    if (!member) return json({ error: 'Create or join a list first', code: 'no_couple' }, 403);
    return handler(request, ctx, { user, member, coupleId: member.couple_id });
  });
}
