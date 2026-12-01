/**
 * Hero metrics: count-up after the homepage load choreography (stats bar timing).
 */
const SEL = '.hero__metrics [data-count-to]';
/** Start counts once the stat bar begins its rise (kept slightly after CSS delay). */
const METRICS_COUNT_START_AFTER_LOAD_MS = 1700;

function formatInt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

let metricsToken = 0;
const pendingTimeouts: ReturnType<typeof setTimeout>[] = [];
let onLoad: (() => void) | null = null;
let boundMetric: Element | null = null;

function clearPending(): void {
  metricsToken += 1;
  pendingTimeouts.forEach((id) => window.clearTimeout(id));
  pendingTimeouts.length = 0;
  if (onLoad) {
    window.removeEventListener('load', onLoad);
    onLoad = null;
  }
  boundMetric = null;
}

function animateCount(
  numEl: HTMLElement,
  target: number,
  durationMs: number,
  delayMs: number,
  token: number
): void {
  const suffixEl = numEl.nextElementSibling;
  const hasSuffix =
    suffixEl instanceof HTMLElement && suffixEl.classList.contains('hero__metric-suffix');

  const start = performance.now() + delayMs;

  const tick = (now: number): void => {
    if (token !== metricsToken) return;
    if (now < start) {
      requestAnimationFrame(tick);
      return;
    }
    const t = Math.min(1, (now - start) / durationMs);
    const eased = easeOutCubic(t);
    const v = Math.round(eased * target);
    numEl.textContent = formatInt(v);
    if (hasSuffix) (suffixEl as HTMLElement).style.opacity = String(0.25 + 0.75 * eased);
    if (t < 1) {
      requestAnimationFrame(tick);
    } else if (token === metricsToken) {
      numEl.textContent = formatInt(target);
      if (hasSuffix) (suffixEl as HTMLElement).style.opacity = '1';
    }
  };

  requestAnimationFrame(tick);
}

export function disposeHeroMetrics(): void {
  clearPending();
}

export function initHeroMetrics(): void {
  const nums = document.querySelectorAll<HTMLElement>(SEL);
  const first = nums[0] ?? null;
  if (first && first === boundMetric) return;
  disposeHeroMetrics();
  if (!first) return;
  boundMetric = first;

  const token = metricsToken;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const countDelayMs = reduced ? 0 : METRICS_COUNT_START_AFTER_LOAD_MS;

  const run = (): void => {
    if (token !== metricsToken) return;
    nums.forEach((el, i) => {
      if (!el.isConnected) return;
      const raw = el.getAttribute('data-count-to');
      const target = raw ? parseInt(raw, 10) : 0;
      const suffixEl = el.nextElementSibling;
      const hasSuffix =
        suffixEl instanceof HTMLElement && suffixEl.classList.contains('hero__metric-suffix');

      if (reduced) {
        el.textContent = formatInt(target);
        if (hasSuffix) suffixEl.style.opacity = '1';
        return;
      }

      el.textContent = '0';
      if (hasSuffix) suffixEl.style.opacity = '0.25';

      animateCount(el, target, 2000, i * 110, token);
    });
  };

  const scheduleRun = (): void => {
    const id = window.setTimeout(() => requestAnimationFrame(run), countDelayMs);
    pendingTimeouts.push(id);
  };

  if (document.readyState === 'complete') {
    scheduleRun();
  } else {
    onLoad = () => scheduleRun();
    window.addEventListener('load', onLoad, { once: true });
  }
}

/**
 * View Transitions do not re-run this module or fire `pagehide`.
 * Re-arm the count-up when the homepage metrics exist; cancel it on the way out
 * so return visits do not stack timers and rAF ticks.
 */
export function armHeroMetrics(): void {
  if (typeof document === 'undefined') return;
  const w = window as Window & { __eagleHeroMetricsOnPageLoad?: () => void };
  if (!w.__eagleHeroMetricsOnPageLoad) {
    w.__eagleHeroMetricsOnPageLoad = () => queueMicrotask(() => initHeroMetrics());
    document.addEventListener('astro:page-load', w.__eagleHeroMetricsOnPageLoad);
    document.addEventListener('astro:before-swap', () => disposeHeroMetrics());
    window.addEventListener('pagehide', () => disposeHeroMetrics());
  }
  queueMicrotask(() => initHeroMetrics());
}
