import type { Gender } from '@/lib/types';

export const SITE = {
  name: 'Reeklam',
  tagline: 'vraies promos mode',
  title: 'Reeklam — Les vraies promos mode au Maroc',
  description:
    'Reeklam repère chaque jour les vraies baisses de prix sur la mode femme, homme et enfant au Maroc. Historique des prix, fausses promos filtrées.',
  locale: 'fr-MA',
  /** Public Telegram channel, shown as a button in the header. Set to null to hide it. */
  telegramUrl: 'https://t.me/reeklam_ma' as string | null,
  /** Shown on the contact page. Set up the address in Cloudflare Email Routing. */
  contactEmail: 'contact@reeklam.ma',
};

/**
 * Database the site reads at build time. Both values are public: the publishable key can only
 * read what row-level security allows. Environment variables override them (see .env.example).
 */
export const SUPABASE = {
  url: 'https://tcsjfqkreqceektalogu.supabase.co',
  publishableKey: 'sb_publishable_cCihiXDolnLBydPGaLKm3g_KNX17m2c',
};

/** Sections that get their own page. `unisexe` items are listed in femme and homme. */
export const SECTIONS = ['femme', 'homme', 'enfant'] as const satisfies readonly Gender[];
export type Section = (typeof SECTIONS)[number];

export const SECTION_LABEL: Record<Section, string> = {
  femme: 'Femme',
  homme: 'Homme',
  enfant: 'Enfant',
};

/** Display order and labels for categories (keys match collector/collect.py). */
export const CATEGORY_LABEL = {
  robes: 'Robes',
  traditionnel: 'Caftans & djellabas',
  jeans: 'Jeans',
  pantalons: 'Pantalons',
  't-shirts': 'T-shirts & tops',
  chemises: 'Chemises',
  pulls: 'Pulls & sweats',
  vestes: 'Vestes & manteaux',
  ensembles: 'Ensembles',
  chaussures: 'Chaussures',
  sacs: 'Sacs',
  accessoires: 'Accessoires',
  parfums: 'Parfums',
  autres: 'Autres',
} as const;

export type Category = keyof typeof CATEGORY_LABEL;
export const CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[];

export const isCategory = (value: string): value is Category => value in CATEGORY_LABEL;

/** Categories with their own page (/parfums/), kept out of the home and section listings. */
export const SEPARATE_CATEGORIES = ['parfums'] as const satisfies readonly Category[];

/**
 * Long listings load in steps: the first cards are in the page's HTML, the rest of the listing
 * comes from /cartes/<listing>/ when the visitor scrolls (or filters), and is revealed in batches.
 */
export const LISTING = {
  /** Cards in the page's own HTML. */
  firstCards: 48,
  /** Cards revealed each time the visitor nears the end of the list. */
  batch: 48,
  /** Most cards one listing holds: beyond this, visitors are sent to a section or a brand. */
  limit: 600,
};
