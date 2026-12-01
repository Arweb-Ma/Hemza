/**
 * Cloudflare Worker in front of the static site. It only handles /img/ (the product photo proxy,
 * see src/lib/images.ts); every other request goes straight to the static files (wrangler.jsonc
 * runs the Worker first for /img/* only).
 */
import { upstreamImageUrl } from '../src/lib/images';

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}
interface Context {
  waitUntil(promise: Promise<unknown>): void;
}

/** Photos are kept a month: the collector gives a changed photo a new URL (`?v=…`). */
const BROWSER_TTL = 30 * 86_400;
const EDGE_TTL = 30 * 86_400;
const MAX_BYTES = 8 * 1024 * 1024;

const reply = (status: number, maxAge = 0): Response =>
  new Response(null, {
    status,
    headers: maxAge ? { 'Cache-Control': `public, max-age=${maxAge}` } : {},
  });

async function proxyImage(request: Request, context: Context): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return reply(405);
  const url = new URL(request.url);
  const upstream = upstreamImageUrl(url);
  if (!upstream) return reply(400);

  const cache = (caches as unknown as { default: Cache }).default;
  const cacheKey = new Request(url.toString(), { method: 'GET' });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  let response: Response;
  try {
    response = await fetch(upstream.toString(), {
      // No Referer: some shops refuse photos requested from another site.
      headers: { Accept: 'image/avif,image/webp,image/*;q=0.8', 'User-Agent': 'Mozilla/5.0' },
      cf: { cacheEverything: true, cacheTtl: EDGE_TTL },
    } as RequestInit);
  } catch {
    return reply(502);
  }
  const type = (response.headers.get('Content-Type') ?? '').toLowerCase();
  const size = Number(response.headers.get('Content-Length') ?? 0);
  // SVG can carry scripts: never serve it from our own domain.
  if (!response.ok || !type.startsWith('image/') || type.includes('svg') || size > MAX_BYTES) {
    return reply(response.status === 404 ? 404 : 502, 3600);
  }

  const image = new Response(response.body, {
    headers: {
      'Content-Type': type,
      'Cache-Control': `public, max-age=${BROWSER_TTL}, immutable`,
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'X-Content-Type-Options': 'nosniff',
    },
  });
  context.waitUntil(cache.put(cacheKey, image.clone()));
  return image;
}

export default {
  fetch(request: Request, env: Env, context: Context): Promise<Response> {
    const { pathname } = new URL(request.url);
    return pathname === '/img/' ? proxyImage(request, context) : env.ASSETS.fetch(request);
  },
};
