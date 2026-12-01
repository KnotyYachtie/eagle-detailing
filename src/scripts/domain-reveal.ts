/**
 * Domains section: header lines (`[data-domains-abyss]`) reveal on intersection.
 * Optional `[data-domain-reveal]` targets (e.g. a future band shell) arm only after `.domains__intro`
 * reveals; the drift layout uses `[data-drifts-in]` in `domains-drift.ts` instead.
 */
const CARD_SEL = '[data-domain-reveal]';
const ABYSS_SEL = '[data-domains-abyss]';
const INTRO_SEL = '.domains__intro[data-domains-abyss]';

const ABYSS_REVEAL_DELAY_MS = 100;
/** After intro gets `domains-abyss-in`, wait this long before cards can intersect-reveal */
const INTRO_HEAD_START_BEFORE_CARDS_MS = 520;
const CARD_REVEAL_DELAY_MS = 80;

let revealStop: (() => void) | null = null;

export function disposeDomainReveal(): void {
  revealStop?.();
  revealStop = null;
}

export function initDomainReveal(): void {
  disposeDomainReveal();

  const cards = document.querySelectorAll<HTMLElement>(CARD_SEL);
  const abyssEls = document.querySelectorAll<HTMLElement>(ABYSS_SEL);
  const introEl = document.querySelector<HTMLElement>(INTRO_SEL);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reduce) {
    cards.forEach((el) => el.classList.add('active'));
    abyssEls.forEach((el) => el.classList.add('domains-abyss-in'));
    return;
  }

  if (!cards.length && !abyssEls.length) return;

  const disconnectors: Array<() => void> = [];
  const pendingTimeouts: ReturnType<typeof setTimeout>[] = [];
  let cardsArmed = false;

  function armCardReveal(): void {
    if (cardsArmed || !cards.length) return;
    cardsArmed = true;

    const cardObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          cardObserver.unobserve(el);
          const id = window.setTimeout(() => {
            el.classList.add('active');
          }, CARD_REVEAL_DELAY_MS);
          pendingTimeouts.push(id);
        }
      },
      { root: null, rootMargin: '0px 0px 16% 0px', threshold: 0.06 }
    );

    cards.forEach((el) => cardObserver.observe(el));
    disconnectors.push(() => cardObserver.disconnect());
  }

  if (abyssEls.length > 0) {
    const abyssObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          abyssObserver.unobserve(el);
          const id = window.setTimeout(() => {
            el.classList.add('domains-abyss-in');
            if (el.matches(INTRO_SEL)) {
              const armId = window.setTimeout(() => {
                armCardReveal();
              }, INTRO_HEAD_START_BEFORE_CARDS_MS);
              pendingTimeouts.push(armId);
            }
          }, ABYSS_REVEAL_DELAY_MS);
          pendingTimeouts.push(id);
        }
      },
      { root: null, rootMargin: '0px 0px -10% 0px', threshold: 0.22 }
    );

    abyssEls.forEach((el) => abyssObserver.observe(el));
    disconnectors.push(() => abyssObserver.disconnect());
  }

  if (!introEl) {
    armCardReveal();
  }

  revealStop = () => {
    pendingTimeouts.forEach((id) => clearTimeout(id));
    pendingTimeouts.length = 0;
    disconnectors.forEach((fn) => fn());
    disconnectors.length = 0;
  };
}

/**
 * Same navigation contract as domains drift: the module runs once, View Transitions
 * do not fire `pagehide`, so observers are cleared on swap and rebound when this page's nodes exist.
 */
export function armDomainReveal(): void {
  if (typeof document === 'undefined') return;
  const w = window as Window & { __eagleDomainRevealOnPageLoad?: () => void };
  if (!w.__eagleDomainRevealOnPageLoad) {
    w.__eagleDomainRevealOnPageLoad = () => queueMicrotask(() => initDomainReveal());
    document.addEventListener('astro:page-load', w.__eagleDomainRevealOnPageLoad);
    document.addEventListener('astro:before-swap', () => disposeDomainReveal());
    window.addEventListener('pagehide', () => disposeDomainReveal());
  }
  queueMicrotask(() => initDomainReveal());
}
