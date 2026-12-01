import { SECTIONS, SEPARATE_CATEGORIES } from '@/config/site';
import { brandsIn, categoriesIn, filterDeals } from './deals';
import type { Deal } from './types';

/** Key of the home page listing (other keys are their URL path: `femme/robes`, `marques/zara`). */
export const HOME_LISTING = 'accueil';

/**
 * Every listing of the site and the deals it holds. Pages and their /cartes/ fragments both read
 * from here, so the fragment always continues exactly the list its page started.
 */
export function buildListings(all: readonly Deal[]): Map<string, Deal[]> {
  const listings = new Map<string, Deal[]>();
  // Fashion only: perfumes (and any other separate category) have their own page.
  const fashion = filterDeals(all, { exclude: SEPARATE_CATEGORIES });
  listings.set(HOME_LISTING, fashion);
  for (const section of SECTIONS) {
    const sectionDeals = filterDeals(fashion, { section });
    listings.set(section, sectionDeals);
    for (const category of categoriesIn(sectionDeals)) {
      listings.set(`${section}/${category}`, filterDeals(sectionDeals, { category }));
    }
  }
  for (const category of SEPARATE_CATEGORIES) {
    listings.set(category, filterDeals(all, { category }));
  }
  for (const brand of brandsIn(all)) {
    listings.set(`marques/${brand.slug}`, filterDeals(all, { store: brand.name }));
  }
  return listings;
}

const cache = new WeakMap<readonly Deal[], Map<string, Deal[]>>();

/** The deals of one listing (empty when the key is unknown). Built once per feed. */
export function listing(all: readonly Deal[], key: string): Deal[] {
  let listings = cache.get(all);
  if (!listings) {
    listings = buildListings(all);
    cache.set(all, listings);
  }
  return listings.get(key) ?? [];
}

/** All listing keys, for the /cartes/ fragments. */
export function listingKeys(all: readonly Deal[]): string[] {
  listing(all, HOME_LISTING);
  return [...cache.get(all)!.keys()];
}
