/**
 * Product photos are served from our own domain (`/img/?u=<photo URL>`) by the Worker in
 * worker/index.ts, which fetches each photo once from the shop's CDN and keeps it in Cloudflare's
 * cache. Shops can no longer block or slow our pages by refusing hotlinks, and visitors' browsers
 * only talk to reeklam.ma.
 *
 * Only photos from the shops' own image hosts are proxied, so the Worker can't be used to fetch
 * anything else. A photo on an unknown host is linked directly (and the build says so).
 */
export const IMAGE_PATH = '/img/';

/** Image hosts of the stores in collector/stores.json. A domain also covers its subdomains. */
export const IMAGE_HOSTS = [
  'cdn.shopify.com',
  'lacoste.ma',
  'aldoshoes.ma',
  'skechers.ma',
  'kiabi.ma',
  'marwa.com',
  'beautysuccess.co',
  'zara.net',
  'bershka.net',
  'pullandbear.net',
  'lefties.com',
  'mediadecathlon.com',
  'decathlon.ma',
  'img-lcwaikiki.mncdn.com',
  'lcwaikiki.ma',
  'defacto.com.tr',
  'defacto.com',
] as const;

export function isAllowedImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return IMAGE_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

/** The photo a proxy request asks for, or null if it isn't one we serve. */
export function upstreamImageUrl(request: URL): URL | null {
  if (request.pathname !== IMAGE_PATH) return null;
  const target = request.searchParams.get('u');
  if (!target) return null;
  try {
    const url = new URL(target);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (url.username || url.password || url.port) return null;
    return isAllowedImageHost(url.hostname) ? url : null;
  } catch {
    return null;
  }
}

const warned = new Set<string>();

/**
 * The `src` for a product photo. `proxy` is off in `astro dev`, where there is no Worker.
 * Unknown hosts are linked directly (one build warning per host, to add it to IMAGE_HOSTS).
 */
export function imageSrc(url: string, { proxy }: { proxy: boolean }): string {
  if (!proxy) return url;
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return url;
  }
  if (!isAllowedImageHost(host)) {
    if (!warned.has(host)) {
      warned.add(host);
      console.warn(`[reeklam] Image host not proxied, add it to IMAGE_HOSTS: ${host}`);
    }
    return url;
  }
  return `${IMAGE_PATH}?u=${encodeURIComponent(url)}`;
}
