// GET /api/auth/providers → { google, apple, facebook, email }
// Which sign-in buttons to show, based on what's switched on in Supabase → Authentication → Sign In / Providers.
import { connection } from 'next/server';
import { json } from '@/lib/server/http';
import { publishableKey, supabaseUrl } from '@/lib/supabase/config';

export async function GET() {
  await connection();
  const off = { google: false, apple: false, facebook: false, email: true };
  const url = supabaseUrl();
  const key = publishableKey();
  if (!url || !key) return json(off);
  try {
    const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return json(off);
    const s = (await res.json()) as { external?: Record<string, boolean> };
    const e = s.external ?? {};
    return json({ google: !!e.google, apple: !!e.apple, facebook: !!e.facebook, email: e.email !== false });
  } catch {
    return json(off);
  }
}
