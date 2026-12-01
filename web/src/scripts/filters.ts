/**
 * Client-side filtering, sorting and infinite scroll of the deal grid on the current page.
 * The first cards are server-rendered; the rest of the listing (a static HTML fragment, see
 * pages/cartes/) is fetched when the visitor nears the end of the list or changes a filter, and
 * matching cards are then revealed one batch at a time.
 * The visitor's choices (not the search text) are remembered in this browser.
 */
type SortKey = 'score' | 'saved' | 'discount' | 'price' | 'recent';

interface Fields {
  q: HTMLInputElement;
  sort: HTMLSelectElement;
  minDiscount: HTMLSelectElement;
  store?: HTMLSelectElement;
  max: HTMLInputElement;
  maxOut: HTMLOutputElement;
  verifiedOnly: HTMLInputElement;
  hideAlwaysOnSale: HTMLInputElement;
}

const STORAGE_KEY = 'hemza:filters';
const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

const num = (card: HTMLElement, key: string): number => Number(card.dataset[key] ?? 0);
const has = (card: HTMLElement, key: string): boolean => key in card.dataset;

const comparators: Record<SortKey, (a: HTMLElement, b: HTMLElement) => number> = {
  score: (a, b) =>
    Number(has(b, 'verified')) - Number(has(a, 'verified')) ||
    num(b, 'score') - num(a, 'score') ||
    num(b, 'saved') - num(a, 'saved'),
  saved: (a, b) => num(b, 'saved') - num(a, 'saved'),
  discount: (a, b) => num(b, 'discount') - num(a, 'discount'),
  price: (a, b) => num(a, 'price') - num(b, 'price'),
  recent: (a, b) => (b.dataset.observed ?? '').localeCompare(a.dataset.observed ?? ''),
};

interface Saved {
  sort?: string;
  minDiscount?: string;
  store?: string;
  verifiedOnly?: boolean;
  hideAlwaysOnSale?: boolean;
}

function load(): Saved {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Saved;
  } catch {
    return {};
  }
}

function save(fields: Fields): void {
  try {
    const saved: Saved = {
      sort: fields.sort.value,
      minDiscount: fields.minDiscount.value,
      store: fields.store?.value,
      verifiedOnly: fields.verifiedOnly.checked,
      hideAlwaysOnSale: fields.hideAlwaysOnSale.checked,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // Storage unavailable (private mode, blocked): filters still work for this visit.
  }
}

/** Select an option only if this page offers it (a shop may not be in every listing). */
function restoreSelect(select: HTMLSelectElement | undefined, value: string | undefined): void {
  if (select && value !== undefined && [...select.options].some((o) => o.value === value)) {
    select.value = value;
  }
}

/** How far below the screen the end of the list starts loading more cards. */
const PRELOAD_MARGIN_PX = 900;

export function initFilters(): void {
  const form = document.querySelector<HTMLFormElement>('[data-filters]');
  const grid = document.querySelector<HTMLElement>('[data-deal-grid]');
  if (!form || !grid) return;

  const cards = Array.from(grid.querySelectorAll<HTMLElement>('[data-deal]'));
  const count = document.querySelector<HTMLElement>('[data-deal-count]');
  const empty = document.querySelector<HTMLElement>('[data-deal-empty]');
  const more = document.querySelector<HTMLElement>('[data-deal-more]');
  const moreButton = document.querySelector<HTMLButtonElement>('[data-deal-more-button]');
  const fields = form.elements as unknown as Fields;

  const batch = Number(grid.dataset.batch) || 48;
  const total = Number(grid.dataset.total) || cards.length;
  const restUrl = grid.dataset.rest;
  /** Cards that may be shown right now: grows by `batch` as the visitor scrolls. */
  let budget = cards.length;
  let rest: 'none' | 'idle' | 'loading' | 'done' = restUrl ? 'idle' : 'none';
  let restLoad: Promise<void> | undefined;
  let matching = cards.length;
  /** Set when fetching the rest failed: no automatic retries, the button still tries again. */
  let failed = false;

  const saved = load();
  restoreSelect(fields.sort, saved.sort);
  restoreSelect(fields.minDiscount, saved.minDiscount);
  restoreSelect(fields.store, saved.store);
  fields.verifiedOnly.checked = saved.verifiedOnly ?? false;
  fields.hideAlwaysOnSale.checked = saved.hideAlwaysOnSale ?? false;

  /** Fetches the rest of the listing once; a failed attempt can be retried. */
  function loadRest(): Promise<void> {
    if (rest !== 'idle') return restLoad ?? Promise.resolve();
    rest = 'loading';
    restLoad = fetch(restUrl!)
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.text();
      })
      .then((html) => {
        const template = document.createElement('template');
        template.innerHTML = html;
        const added = Array.from(template.content.querySelectorAll<HTMLElement>('[data-deal]'));
        added.forEach((card) => (card.hidden = true));
        grid!.append(...added);
        cards.push(...added);
        rest = 'done';
      })
      .catch(() => {
        failed = true;
        rest = 'idle';
        restLoad = undefined;
      })
      .then(() => apply());
    return restLoad;
  }

  const hasMore = (): boolean => matching > budget || rest === 'idle' || rest === 'loading';

  function apply(): void {
    const query = fields.q.value.trim().toLowerCase();
    const maxPrice = Number(fields.max.value);
    const minDiscount = Number(fields.minDiscount.value);
    const store = fields.store?.value ?? '';
    const verifiedOnly = fields.verifiedOnly.checked;
    const hideAlwaysOnSale = fields.hideAlwaysOnSale.checked;
    fields.maxOut.value = `${number.format(maxPrice)} DH`;

    const sorted = [...cards].sort(comparators[fields.sort.value as SortKey] ?? comparators.score);
    let visible = 0;
    matching = 0;
    for (const card of sorted) {
      const show =
        num(card, 'price') <= maxPrice &&
        num(card, 'discount') >= minDiscount &&
        (!store || card.dataset.store === store) &&
        (!verifiedOnly || has(card, 'verified')) &&
        // A verified drop is a real drop, even in a shop that is always "on sale".
        (!hideAlwaysOnSale || !has(card, 'alwaysOnSale') || has(card, 'verified')) &&
        (!query || (card.dataset.search ?? '').includes(query));
      if (show) matching++;
      card.hidden = !show || matching > budget;
      if (!card.hidden) visible++;
    }
    grid!.append(...sorted);

    // Until the rest of the listing is here, the exact count is only known server-side.
    const shown = rest === 'done' || rest === 'none' ? matching : Math.max(matching, total);
    if (count) count.textContent = `${shown} promo${shown > 1 ? 's' : ''}`;
    if (empty) empty.hidden = visible > 0 || rest === 'loading';
    if (more) more.hidden = !hasMore();
    requestAnimationFrame(continueIfNearEnd);
  }

  /** Reveals the next batch, fetching the rest of the listing first if needed. */
  function showMore(): void {
    if (matching > budget) {
      budget += batch;
      apply();
    } else if (rest === 'idle') {
      void loadRest().then(() => {
        if (matching > budget) {
          budget += batch;
          apply();
        }
      });
    }
  }

  /** Keeps going while the end of the list is still near the screen (short or filtered lists). */
  function continueIfNearEnd(): void {
    if (!more || more.hidden || rest === 'loading' || failed) return;
    if (more.getBoundingClientRect().top < window.innerHeight + PRELOAD_MARGIN_PX) showMore();
  }

  form.addEventListener('input', () => {
    budget = batch;
    // Filters apply to the whole listing, not only to the cards already here.
    void loadRest();
    apply();
    save(fields);
  });
  form.addEventListener('submit', (event) => event.preventDefault());
  // "reset" fires before the form restores its defaults: re-apply on the next tick.
  form.addEventListener('reset', () =>
    setTimeout(() => {
      budget = batch;
      apply();
      save(fields);
    }),
  );
  moreButton?.addEventListener('click', () => {
    failed = false;
    showMore();
  });
  if (more && 'IntersectionObserver' in window) {
    new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) showMore();
      },
      { rootMargin: `0px 0px ${PRELOAD_MARGIN_PX}px 0px` },
    ).observe(more);
  }

  // Saved filters may hide most of the first cards: fetch the rest straight away.
  const savedFilters =
    (saved.minDiscount !== undefined && saved.minDiscount !== fields.minDiscount.dataset.default) ||
    Boolean(saved.store) ||
    saved.verifiedOnly ||
    saved.hideAlwaysOnSale ||
    (saved.sort !== undefined && saved.sort !== 'score');
  if (savedFilters) void loadRest();
  apply();
  form.hidden = false;
}
