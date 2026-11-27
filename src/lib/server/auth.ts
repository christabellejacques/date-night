import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { ConfigError, errorResponse, json } from './http';

/**
 * Simple shared-passcode auth for a two-person site.
 * Logging in sets an httpOnly cookie holding an HMAC derived from the passcode,
 * so changing APP_PASSCODE signs everyone out.
 */
export const SESSION_COOKIE = 'dn_session';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 180; // 180 days

function passcode(): string {
  const p = process.env.APP_PASSCODE;
  if (!p) throw new ConfigError('APP_PASSCODE is not set on the server');
  return p;
}

function safeEqual(a: string, b: string): boolean {
  const A = Buffer.from(a);
  const B = Buffer.from(b);
  return A.length === B.length && timingSafeEqual(A, B);
}

export function sessionToken(): string {
  return createHmac('sha256', passcode()).update('date-night-session-v1').digest('base64url');
}

export function checkPasscode(input: string): boolean {
  return safeEqual(input, passcode());
}

export function isSignedIn(request: NextRequest): boolean {
  const c = request.cookies.get(SESSION_COOKIE)?.value;
  return !!c && safeEqual(c, sessionToken());
}

type Handler<C> = (request: NextRequest, ctx: C) => Promise<Response>;

/** Wraps a route handler: rejects requests without a valid session and turns thrown errors into JSON. */
export function withAuth<C>(handler: Handler<C>): Handler<C> {
  return async (request, ctx) => {
    try {
      if (!isSignedIn(request)) return json({ error: 'Not signed in' }, 401);
      return await handler(request, ctx);
    } catch (e) {
      return errorResponse(e);
    }
  };
}
