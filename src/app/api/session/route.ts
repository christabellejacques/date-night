// POST /api/session { passcode }  → signs in (sets cookie)
// DELETE /api/session              → signs out
import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, SESSION_MAX_AGE, checkPasscode, sessionToken } from '@/lib/server/auth';
import { errorResponse, json, readJson } from '@/lib/server/http';
import { LoginBody } from '@/lib/validation';

export async function POST(request: NextRequest) {
  try {
    const { passcode } = LoginBody.parse(await readJson(request));
    if (!checkPasscode(passcode)) {
      await new Promise((r) => setTimeout(r, 600)); // slow down guessing
      return json({ error: 'That passcode isn’t right' }, 401);
    }
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, sessionToken(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_MAX_AGE,
    });
    return res;
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
