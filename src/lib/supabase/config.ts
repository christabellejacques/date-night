// Where Supabase lives. NEXT_PUBLIC_ values are safe to send to the browser:
// the publishable key can only sign people in, it can't read any data on its own.
export function supabaseUrl(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
}
export function publishableKey(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
}
