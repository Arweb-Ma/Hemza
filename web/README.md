# Hemza web

The public site: a static [Astro](https://astro.build) project in TypeScript. Every page is
prerendered at build time from the `deals` view in Supabase, so pages are plain HTML, fast, and
readable by search engines. The only client-side script is the filter bar, which also loads long
listings while scrolling: a page holds its first 48 cards, the rest of the listing comes from a
static fragment (`/cartes/<listing>/`) and is revealed 48 cards at a time.

Product photos are served from our domain through `/img/?u=<photo URL>`: a small Worker
(`worker/index.ts`) fetches each photo from the shop's CDN once and keeps it in Cloudflare's cache.
Only the shops' image hosts listed in `src/lib/images.ts` are proxied; add a new store's image host
there (the build warns about unknown hosts, whose photos are then linked directly).

## Commands

| Command           | What it does                                  |
| ----------------- | --------------------------------------------- |
| `npm install`     | Install dependencies                          |
| `npm run dev`     | Local dev server at `localhost:4321`          |
| `npm run build`   | Build the site into `dist/`                   |
| `npm run preview` | Serve the built site locally                  |
| `npm run check`   | Type-check `.astro` and `.ts` files           |
| `npm test`        | Unit tests (Vitest)                           |
| `npm run format`  | Format with Prettier                          |
| `npm run deploy`  | Build, then deploy to Cloudflare (`wrangler`) |

## Data

The database address and publishable key are built in (`src/config/site.ts`); both are public and
read-only, and `.env` can override them. Data is read **at build time**: if the database is
unreachable or has no deals yet, the build falls back to demo data, shows a "Prototype" banner,
and marks pages `noindex`.

Because pages are static, the site must be rebuilt after each price collection (for example with a
Cloudflare deploy hook called at the end of the collector run).

## Structure

```
src/
  config/site.ts        Site name, sections (femme/homme/enfant), category labels
  lib/                  Pure TypeScript, no DOM
    types.ts            Deal and feed types
    data.ts             Loads the feed once per build (live, else demo)
    supabase.ts         Reads the `deals` view and price history; validates rows
    demo.ts             Deterministic sample data
    deals.ts            Scoring, section/category/brand filtering
    listings.ts         Every listing of the site (home, sections, categories, parfums, brands)
    images.ts           Photo proxy URLs and allowed image hosts
    format.ts           Dirham and time formatting
    sparkline.ts        Price-chart geometry
  components/           Astro components with scoped styles
  layouts/BaseLayout    <head>, SEO tags, header, footer
  pages/
    index.astro                 /
    [gender]/index.astro        /femme/  /homme/  /enfant/
    [gender]/[category].astro   /femme/robes/ ...
    promo/[id].astro            /promo/123/  (one page per deal)
    parfums.astro               /parfums/  (perfumes, kept out of the fashion listings)
    marques/index.astro         /marques/
    marques/[brand].astro       /marques/zara/ ...  (one page per brand)
    cartes/[...listing].astro   /cartes/accueil/ ...  (rest of a listing, fetched while scrolling)
    contact.astro
    comment-ca-marche.astro
    404.astro
  scripts/filters.ts    Search, max price, sort (progressive enhancement)
  styles/               Design tokens and global styles
tests/                  Vitest unit tests for lib/
```

## Deploying

`wrangler.jsonc` serves `dist/` as static assets on Cloudflare Workers, with `404.html` for unknown
URLs and `public/_redirects` for old URLs. The Worker in `worker/index.ts` runs only for `/img/*`. Run `npm run deploy`, or connect the repo in Cloudflare (Workers Builds) with root directory
`web`, build command `npm run build`, deploy command `npx wrangler deploy`, and the two variables
from `.env.example`.
