# Our Date Nights

A shared date-night idea picker for two people. You keep one deck of ideas together, draw a random card when you can't decide, save TikToks straight into the right category, and ask Claude for something new.

[![CI](https://github.com/christabellejacques/date-night/actions/workflows/ci.yml/badge.svg)](https://github.com/christabellejacques/date-night/actions/workflows/ci.yml)

## Features

- **Photo-led:** every idea is a big photo card, and the date you draw fills the top of the page. Photos come from the TikTok or website you paste (we keep our own copy, because TikTok's picture links expire). You can also upload your own, paste a picture's link, or let the site find one (Pexels).
- **Tabs along the top:** Everything, Restaurants, Activities, At home, Outdoors, Travel, Favourites and Been there.
- **Draw a date:** draws a random idea you haven't done yet, from whichever tab you're on, within your budget (£ to £££).
- **Paste a TikTok link:** the server reads the video's caption and thumbnail through TikTok's oEmbed API, and Claude turns it into a titled, categorised and priced idea. The video plays inside the site. Instagram, YouTube and ordinary web pages work too, using their preview tags.
- **Share straight from your phone:**
  - Android: install the site, and it appears in TikTok's share sheet.
  - iPhone: use a one-tap Shortcut (see below).
- **Ask Claude:** describe a mood or budget and get three new ideas you can add in one tap.
- **Been there:** the dates you've been on, with the day you went.
- **Private:** one shared passcode, stored as an httpOnly session cookie. The database is only reachable from the server.

## Tech stack

| Area       | Choice                                                                                           |
| ---------- | ------------------------------------------------------------------------------------------------ |
| Framework  | [Next.js 16](https://nextjs.org) (App Router) + React 19 + TypeScript                            |
| Database   | [Supabase](https://supabase.com) Postgres, accessed server-side with row-level security on       |
| AI         | [Claude](https://docs.claude.com) via the Anthropic Messages API (`claude-haiku-5-5` by default) |
| Validation | [Zod](https://zod.dev) on every API input and every model reply                                  |
| Quality    | ESLint, Prettier, Vitest; GitHub Actions runs them all, plus a build, on every push              |
| Hosting    | [Vercel](https://vercel.com)                                                                     |

## Project structure

```
src/
  app/
    page.tsx, layout.tsx, globals.css   the page and design
    manifest.ts, icon.svg               installable app + Android share target
    api/
      session/route.ts      POST sign in, DELETE sign out
      ideas/route.ts        GET list, POST create
      ideas/[id]/route.ts   PATCH update, DELETE
      ideas/[id]/photo/     POST upload / image link / find a photo / remove
      import/route.ts       POST a link → categorised idea
      suggest/route.ts      POST a mood → 3 suggestions
  components/               React components (SiteHeader, Hero, IdeaGrid, IdeaCard, IdeaDialog, AskClaude, …)
  lib/
    categories.ts, types.ts, validation.ts, text.ts   shared by browser and server
    client/                 typed API client + useIdeas hook (optimistic updates, sync)
    server/                 auth, database, photos, Claude, link reading (server-only)
supabase/
  migrations/               the ideas table, then photos (run them in order)
  seed.sql                  optional starter ideas
tests/                      Vitest unit and API tests (outside services are faked)
```

## Getting started

You need **Node.js 22+** ([nodejs.org](https://nodejs.org)) and free accounts on GitHub, Supabase and Vercel. Claude is optional and pay-as-you-go, costing pennies at this scale.

### 1. Clone and install

In VS Code, press **Ctrl/Cmd + Shift + P**, choose **Git: Clone** and paste `https://github.com/christabellejacques/date-night.git`. Or from a terminal:

```bash
git clone https://github.com/christabellejacques/date-night.git
cd date-night
npm install
```

### 2. Create the database

1. At supabase.com, create a **New project**. London is the closest region to you.
2. Open **SQL Editor → New query**, paste the contents of `supabase/migrations/20261127000000_create_ideas.sql`, and select **Run**. Then do the same with `supabase/migrations/20261127120000_add_photos.sql`.
3. Optionally, run `supabase/seed.sql` the same way to get some starter ideas.
4. In **Project Settings**, copy the **Project URL** (under **Data API**; leave off any `/rest/v1/` at the end) and a **secret** key (under **API Keys**, starting `sb_secret_`; older projects call it **service_role**).

### 3. Add your settings

```bash
cp .env.example .env.local
```

Fill in `APP_PASSCODE`, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Optionally, add `ANTHROPIC_API_KEY` (from console.anthropic.com) for Claude, and `PEXELS_API_KEY` (free from pexels.com/api) for automatic photos. `.env.local` is git-ignored.

### 4. Run it

```bash
npm run dev
```

Open http://localhost:3000 and enter your passcode.

### 5. Deploy

1. At vercel.com, select **Add New → Project** and import this repo. The default settings are fine.
2. Add the same environment variables as your `.env.local`, then select **Deploy**.
3. Every push to `main` now redeploys, and pull requests get their own preview links.

## Scripts

| Command                       | What it does                                               |
| ----------------------------- | ---------------------------------------------------------- |
| `npm run dev`                 | Start the dev server                                       |
| `npm run build` / `npm start` | Production build / serve it                                |
| `npm test`                    | Run the tests once (`npm run test:watch` to keep watching) |
| `npm run lint`                | ESLint                                                     |
| `npm run typecheck`           | TypeScript, with Next's generated route types              |
| `npm run format`              | Prettier, to fix formatting                                |
| `npm run check`               | Everything CI runs except the build                        |

## Adding TikToks from your phone

- **Any phone:** in TikTok, tap **Share → Copy link**, open the site, and paste into the box. It imports as soon as you paste.
- **Android:** open the site in Chrome and choose **⋮ → Install app**. "Date Nights" then appears under TikTok's **Share → More**.
- **iPhone:**
  1. In the Shortcuts app, create a new shortcut and turn on **Show in Share Sheet** for **URLs**.
  2. Add the action **Open URLs** with `https://YOUR-SITE.vercel.app/?url=` followed by **Shortcut Input**.
  3. In TikTok, choose **Share → More → your shortcut**.

## How the TikTok import works

1. Short links like `vm.tiktok.com/…` are followed to the full video URL. Links to private or local addresses are refused.
2. TikTok's public oEmbed endpoint provides the caption, creator and thumbnail. Other sites use their Open Graph tags.
3. If the video or URL is already saved, the existing card is returned instead of a duplicate.
4. Claude gets the caption and returns `{title, cat, cost, note, location}`, which is validated with Zod. If Claude isn't configured or replies with something unusable, a keyword matcher picks the category instead.

TikTok thumbnail URLs expire after a few days, so the server saves its own copy to Supabase Storage at import time. Links without a picture get a stock photo when `PEXELS_API_KEY` is set. Otherwise the card shows its category name in large type until you add a photo.

## Security notes

- The passcode is compared in constant time, and wrong guesses are slowed down. The session cookie is an HMAC derived from the passcode, so changing `APP_PASSCODE` signs everyone out.
- Row-level security is on with no policies, so the Supabase anon key can't read anything. Only the server, using the service role key, can access the table.
- Captions are passed to Claude as data, and everything that comes back is validated before it's saved.

## Ideas for later

- Separate logins for each of you (Supabase Auth)
- Both of you vote yes before a date is drawn
- A map view for Travel ideas

## License

[MIT](LICENSE)
