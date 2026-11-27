// In-memory fakes for the outside services the API talks to: Supabase's REST API, TikTok and Claude.
import { vi } from 'vitest';
import type { Idea } from '@/lib/types';

export const TIKTOK_ID = '7301234567890123456';
const TIKTOK_FULL = `https://www.tiktok.com/@londoneats/video/${TIKTOK_ID}`;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export function installFakes() {
  const rows: Idea[] = [];
  const calls = { claude: 0, claudePrompts: [] as string[] };
  let claudeReply =
    '{"title":"Omakase in Marylebone","cat":"restaurants","cost":3,"note":"Tiny counter, book ahead.","location":"Marylebone, London"}';

  const filter = (u: URL) => {
    let out = rows;
    for (const [k, v] of u.searchParams) {
      if (v.startsWith('eq.')) out = out.filter((r) => String(r[k as keyof Idea]) === v.slice(3));
    }
    return out;
  };

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = (init.method ?? 'GET').toUpperCase();
    const headers = new Headers(init.headers);
    const single = (headers.get('accept') ?? '').includes('vnd.pgrst.object');
    const reply = (list: Idea[], status = 200) => {
      if (!single) return json(list, status);
      if (list.length !== 1) return json({ code: 'PGRST116', message: 'not found', details: '', hint: '' }, 406);
      return json(list[0], status);
    };

    // TikTok short link → redirect to the full URL
    if (url.startsWith('https://vm.tiktok.com/')) {
      const r = new Response('', { status: 200 });
      Object.defineProperty(r, 'url', { value: `${TIKTOK_FULL}?is_from_webapp=1` });
      return r;
    }
    if (url.startsWith('https://www.tiktok.com/oembed')) {
      return json({
        title: 'This hidden omakase in Marylebone is unreal 🍣 #london #datenight',
        author_unique_id: 'londoneats',
        thumbnail_url: 'https://p16.tiktokcdn.com/thumb.jpg',
        html: `<blockquote data-video-id="${TIKTOK_ID}"></blockquote>`,
      });
    }
    if (url === 'https://api.anthropic.com/v1/messages') {
      calls.claude++;
      calls.claudePrompts.push(JSON.parse(String(init.body)).messages[0].content);
      return json({ content: [{ type: 'text', text: claudeReply }] });
    }
    if (url.startsWith('https://blog.example.com/')) {
      return new Response(
        `<html><head><title>x</title><meta property="og:title" content="Wild swimming spots near London"><meta property="og:image" content="https://blog.example.com/a.jpg"></head></html>`,
        { headers: { 'content-type': 'text/html' } },
      );
    }

    if (url.startsWith('https://fake.supabase.co/rest/v1/ideas')) {
      const u = new URL(url);
      if (method === 'GET') {
        const order = u.searchParams.get('order');
        const list = [...filter(u)];
        if (order?.startsWith('created_at.desc')) list.sort((a, b) => b.created_at.localeCompare(a.created_at));
        const limit = Number(u.searchParams.get('limit') ?? Infinity);
        return reply(list.slice(0, limit));
      }
      if (method === 'POST') {
        const body = JSON.parse(String(init.body));
        const items = (Array.isArray(body) ? body : [body]).map((b) => ({
          id: crypto.randomUUID(),
          created_at: new Date(Date.now() + rows.length).toISOString(),
          ...b,
        }));
        rows.push(...items);
        return reply(items, 201);
      }
      if (method === 'PATCH') {
        const changes = JSON.parse(String(init.body));
        const hit = filter(u);
        hit.forEach((r) => Object.assign(r, changes));
        return reply(hit);
      }
      if (method === 'DELETE') {
        for (const r of filter(u)) rows.splice(rows.indexOf(r), 1);
        return new Response(null, { status: 204 });
      }
    }
    throw new Error(`Unexpected fetch: ${method} ${url}`);
  });

  vi.stubGlobal('fetch', fetchMock);
  return {
    rows,
    calls,
    fetchMock,
    setClaudeReply: (t: string) => {
      claudeReply = t;
    },
  };
}
