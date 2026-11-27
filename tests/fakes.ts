// In-memory fakes for the outside services the API talks to: Supabase's database (PostgREST) and
// storage, TikTok, Claude, Pexels and a few websites. Installed by stubbing global fetch.
import { vi } from 'vitest';

export const TIKTOK_ID = '7301234567890123456';
const TIKTOK_FULL = `https://www.tiktok.com/@londoneats/video/${TIKTOK_ID}`;
const DB = 'https://fake.supabase.co';

type Row = Record<string, unknown>;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const DEFAULTS: Record<string, () => Row> = {
  ideas: () => ({
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
    note: '',
    location: '',
    fav: false,
    done: false,
    done_at: null,
    planned_for: null,
    plan_note: '',
    couple_id: null,
    created_by: null,
    photo: null,
  }),
  couples: () => ({ id: crypto.randomUUID(), created_at: new Date().toISOString(), name: 'Our Date Nights' }),
  members: () => ({ joined_at: new Date().toISOString(), display_name: '' }),
  votes: () => ({ created_at: new Date().toISOString() }),
};
const UNIQUE: Record<string, string[][]> = {
  members: [['user_id']],
  couples: [['invite_code']],
  votes: [['idea_id', 'user_id']],
};

/** Applies PostgREST filters from the query string: eq., neq., is.null, in.(a,b). */
function matches(row: Row, params: URLSearchParams): boolean {
  for (const [key, raw] of params) {
    if (['select', 'order', 'limit', 'on_conflict', 'columns'].includes(key)) continue;
    const v = String(row[key] ?? 'null');
    if (raw.startsWith('eq.') && v !== raw.slice(3)) return false;
    if (raw.startsWith('neq.') && v === raw.slice(4)) return false;
    if (raw === 'is.null' && row[key] != null) return false;
    if (raw.startsWith('in.(')) {
      const list = raw
        .slice(4, -1)
        .split(',')
        .map((s) => s.replace(/^"|"$/g, ''));
      if (!list.includes(v)) return false;
    }
  }
  return true;
}

export function installFakes() {
  const tables: Record<string, Row[]> = { ideas: [], couples: [], members: [], votes: [] };
  const calls = {
    claude: 0,
    claudePrompts: [] as string[],
    uploads: [] as { path: string; type: string; size: number }[],
    pexels: [] as string[],
  };
  let claudeReply =
    '{"title":"Omakase in Marylebone","cat":"restaurants","cost":3,"note":"Tiny counter, book ahead.","location":"Marylebone, London"}';

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = (init.method ?? 'GET').toUpperCase();
    const headers = new Headers(init.headers);

    // ----- TikTok, websites, images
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
    if (url.startsWith('https://p16.tiktokcdn.com/') || url.startsWith('https://images.example.com/')) {
      return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]), {
        headers: { 'content-type': 'image/jpeg' },
      });
    }
    if (url.startsWith('https://notanimage.example.com/')) {
      return new Response('<html></html>', { headers: { 'content-type': 'text/html' } });
    }
    if (url.startsWith('https://blog.example.com/')) {
      return new Response(
        `<html><head><title>x</title><meta property="og:title" content="Wild swimming spots near London"><meta property="og:image" content="https://blog.example.com/a.jpg"></head></html>`,
        { headers: { 'content-type': 'text/html' } },
      );
    }

    // ----- Claude and Pexels
    if (url === 'https://api.anthropic.com/v1/messages') {
      calls.claude++;
      calls.claudePrompts.push(JSON.parse(String(init.body)).messages[0].content);
      return json({ content: [{ type: 'text', text: claudeReply }] });
    }
    if (url.startsWith('https://api.pexels.com/v1/search')) {
      const q = new URL(url).searchParams.get('query') ?? '';
      calls.pexels.push(q);
      if (q.includes('nothingmatches')) return json({ photos: [] });
      return json({
        photos: [
          {
            src: { large2x: `https://images.pexels.com/${encodeURIComponent(q)}.jpg` },
            photographer: 'Ana Lens',
            url: 'https://www.pexels.com/photo/1/',
          },
        ],
      });
    }

    // ----- Supabase Storage
    if (url.startsWith(`${DB}/storage/v1/object/photos/`) && method === 'POST') {
      const path = url.slice(`${DB}/storage/v1/object/photos/`.length);
      const body = init.body as Blob | ArrayBuffer;
      const size = body instanceof Blob ? body.size : body instanceof ArrayBuffer ? body.byteLength : 1;
      calls.uploads.push({ path, type: headers.get('content-type') ?? '', size });
      return json({ Key: `photos/${path}`, Id: crypto.randomUUID() });
    }

    // ----- Supabase database (PostgREST)
    const rest = url.match(/^https:\/\/fake\.supabase\.co\/rest\/v1\/(\w+)(\?.*)?$/);
    if (rest) {
      const table = rest[1];
      const rows = (tables[table] ??= []);
      const u = new URL(url);
      const params = u.searchParams;
      const single = (headers.get('accept') ?? '').includes('vnd.pgrst.object');
      const prefer = headers.get('prefer') ?? '';
      const reply = (list: Row[], status = 200) => {
        if (!single) return json(list, status);
        if (list.length !== 1) return json({ code: 'PGRST116', message: 'not found', details: '', hint: '' }, 406);
        return json(list[0], status);
      };

      if (method === 'GET') {
        let list = rows.filter((r) => matches(r, params));
        const order = params.get('order');
        if (order) {
          const [col, dir] = order.split('.');
          list = [...list].sort((a, b) => String(a[col]).localeCompare(String(b[col])) * (dir === 'desc' ? -1 : 1));
        }
        const limit = Number(params.get('limit') ?? Infinity);
        return reply(list.slice(0, limit));
      }
      if (method === 'POST') {
        const body = JSON.parse(String(init.body));
        const upsert = prefer.includes('resolution=merge-duplicates');
        const out: Row[] = [];
        for (const b of Array.isArray(body) ? body : [body]) {
          const keys = UNIQUE[table] ?? [];
          const clash = rows.find((r) => keys.some((k) => k.every((c) => r[c] === b[c])));
          if (clash && upsert) {
            Object.assign(clash, b);
            out.push(clash);
            continue;
          }
          if (clash) return json({ code: '23505', message: 'duplicate key value', details: '', hint: '' }, 409);
          const row = { ...(DEFAULTS[table]?.() ?? {}), ...b };
          rows.push(row);
          out.push(row);
        }
        return reply(out, 201);
      }
      if (method === 'PATCH') {
        const changes = JSON.parse(String(init.body));
        const hit = rows.filter((r) => matches(r, params));
        hit.forEach((r) => Object.assign(r, changes));
        return reply(hit);
      }
      if (method === 'DELETE') {
        for (const r of rows.filter((r) => matches(r, params))) rows.splice(rows.indexOf(r), 1);
        return new Response(null, { status: 204 });
      }
    }
    throw new Error(`Unexpected fetch: ${method} ${url}`);
  });

  vi.stubGlobal('fetch', fetchMock);
  return {
    tables,
    rows: tables.ideas,
    calls,
    fetchMock,
    setClaudeReply: (t: string) => {
      claudeReply = t;
    },
  };
}
