// For email links that carry a token_hash (if you customise Supabase's email templates).
import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { safeNext } from '@/lib/safe-next';
import { supabaseForRoute } from '@/lib/server/supabase-route';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const tokenHash = params.get('token_hash');
  const type = params.get('type') as EmailOtpType | null;
  const next = safeNext(params.get('next'), type === 'recovery' ? '/reset-password' : '/');
  if (tokenHash && type) {
    const response = NextResponse.redirect(new URL(next, request.url));
    const { error } = await supabaseForRoute(request, response).auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return response;
  }
  return NextResponse.redirect(
    new URL(`/login?error=${encodeURIComponent('That link has expired or was already used.')}`, request.url),
  );
}
