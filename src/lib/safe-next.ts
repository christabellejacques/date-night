/** Only allow redirects to pages on this site, e.g. "/invite/ABCD2345", never "https://…" or "//evil.com". */
export function safeNext(next: string | null | undefined, fallback = '/'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  return next;
}
