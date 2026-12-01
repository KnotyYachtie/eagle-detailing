/**
 * One Rellax instance with a destroy that also drops the scroll / resize / touch
 * listeners Rellax.add leaves behind once its rAF loop parks.
 * Rellax.destroy() only cancels the loop and, when the loop is already parked,
 * does not remove those listeners — so each navigation used to leak a set.
 */

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-expect-error — rellax ships without types
import Rellax from 'rellax';

type RellaxInstance = { destroy: () => void; refresh?: () => void };

type RellaxOptions = {
  center?: boolean;
  round?: boolean;
  vertical?: boolean;
  horizontal?: boolean;
};

type TrackedListener = {
  target: EventTarget;
  type: string;
  /** Function actually registered (wrapper so re-entry stays inside the Rellax depth). */
  fn: EventListenerOrEventListenerObject;
  /** Function Rellax closes over and later passes to removeEventListener. */
  orig: EventListenerOrEventListenerObject;
  opts: boolean | AddEventListenerOptions | undefined;
};

type PatchedFns = {
  addEventListener: EventTarget['addEventListener'];
  removeEventListener: EventTarget['removeEventListener'];
};

/**
 * Only one mounted instance should own the patched addEventListener / rAF pair.
 * Callers dispose on `astro:before-swap` before the next page mounts another.
 */
let activeRestore: (() => void) | null = null;

export function mountRellax(selector: string, options: RellaxOptions): { destroy: () => void } | null {
  if (typeof document === 'undefined') return null;
  if (!document.querySelector(selector)) return null;

  const tracked: TrackedListener[] = [];
  let depth = 0;

  const origWinAdd = window.addEventListener;
  const origWinRemove = window.removeEventListener;
  const origDocAdd = document.addEventListener;
  const origDocRemove = document.removeEventListener;
  const origRAF = window.requestAnimationFrame.bind(window);
  const prevRestore = activeRestore;

  const saved = new Map<EventTarget, PatchedFns>();

  function remember(target: EventTarget): void {
    if (saved.has(target)) return;
    saved.set(target, {
      addEventListener: target.addEventListener,
      removeEventListener: target.removeEventListener,
    });
  }

  function patchTarget(target: EventTarget, origAdd: PatchedFns['addEventListener'], origRemove: PatchedFns['removeEventListener']): void {
    remember(target);
    target.addEventListener = function (
      this: EventTarget,
      type: string,
      fn: EventListenerOrEventListenerObject,
      opts?: boolean | AddEventListenerOptions
    ) {
      if (depth > 0 && (this === window || this === document)) {
        const wrapped: EventListener = (event) => {
          depth += 1;
          try {
            if (typeof fn === 'function') return fn.call(this, event);
            return fn.handleEvent(event);
          } finally {
            depth -= 1;
          }
        };
        tracked.push({ target: this, type, fn: wrapped, orig: fn, opts });
        return origAdd.call(this, type, wrapped, opts);
      }
      return origAdd.call(this, type, fn, opts);
    } as EventTarget['addEventListener'];

    target.removeEventListener = function (
      this: EventTarget,
      type: string,
      fn: EventListenerOrEventListenerObject,
      opts?: boolean | AddEventListenerOptions
    ) {
      const idx = tracked.findIndex(
        (row) => row.target === this && row.type === type && (row.fn === fn || row.orig === fn)
      );
      if (idx >= 0) {
        const row = tracked[idx];
        tracked.splice(idx, 1);
        return origRemove.call(this, type, row.fn, opts);
      }
      return origRemove.call(this, type, fn, opts);
    } as EventTarget['removeEventListener'];
  }

  patchTarget(window, origWinAdd, origWinRemove);
  patchTarget(document, origDocAdd, origDocRemove);

  window.requestAnimationFrame = ((cb: FrameRequestCallback) => {
    if (depth > 0) {
      const wrapped: FrameRequestCallback = (time) => {
        depth += 1;
        try {
          cb(time);
        } finally {
          depth -= 1;
        }
      };
      return origRAF(wrapped);
    }
    return origRAF(cb);
  }) as typeof window.requestAnimationFrame;

  let instance: RellaxInstance | null = null;
  depth += 1;
  try {
    instance = new Rellax(selector, options) as RellaxInstance;
  } catch {
    instance = null;
  } finally {
    depth -= 1;
  }

  let destroyed = false;

  const restore = (): void => {
    window.requestAnimationFrame = origRAF as typeof window.requestAnimationFrame;
    for (const [target, fns] of saved) {
      target.addEventListener = fns.addEventListener;
      target.removeEventListener = fns.removeEventListener;
    }
    saved.clear();
    if (activeRestore === restore) activeRestore = prevRestore;
  };

  activeRestore = restore;

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      depth += 1;
      try {
        instance?.destroy?.();
      } catch {
        /* instance may already be torn down with the page */
      } finally {
        depth -= 1;
      }
      for (const row of tracked) {
        try {
          const remove = row.target === document ? origDocRemove : origWinRemove;
          remove.call(row.target, row.type, row.fn, row.opts);
        } catch {
          /* ignore */
        }
      }
      tracked.length = 0;
      restore();
    },
  };
}
