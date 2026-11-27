// Where Google/Apple/Facebook, email confirmation and password-reset links come back to.
// Swaps the one-time code for a login session, then carries on to `next`.
import { NextResponse, type NextRequest } from 'next/server';
import { safeNext } from '@/lib/safe-next';
import { supabaseForRoute } from '@/lib/server/supabase-route';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNext(params.get('next'));
  const failed = (message: string) =>
    NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(message)}`, request.url));

  const providerError = params.get('error_description') || params.get('error');
  if (providerError) return failed(providerError);

  const code = params.get('code');
  if (!code) return failed('That sign-in link is incomplete. Please try again.');

  const response = NextResponse.redirect(new URL(next, request.url));
  const { error } = await supabaseForRoute(request, response).auth.exchangeCodeForSession(code);
  if (error) return failed('That link has expired or was already used. Please try again.');
  return response;
}
