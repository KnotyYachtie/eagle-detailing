# Eagle Detailing – Homepage Hero & Metrics Worklog

_Date range: Apr 14–16, 2026 (approx.)_

This document summarizes the sequence of changes and decisions made to the Eagle Detailing homepage hero (`index.astro`) and related layout/animation behavior.

### Addendum — agent-facing summary (post–sticky regression)

For **current** guidance (soft mobile top edge, iOS compositing, prescroll, `theme-color` vs layout), treat **`documentation/design-system/design.md` → “Homepage hero — iOS / Safari”** plus **`docs/design-system/decision-trees.md` §A** and **`docs/design-system/heuristics.md`** as canonical. **Short version:** the premium top read came back with **`position: absolute`** on **`.site-header--transparent`**, hero-owned softening (scrim / media placeholder), and **avoiding** sticky header + synthetic header feathers; **`theme-color` / canvas tweaks alone** did not recreate the feathered edge.

**Addendum — site shell (Apr 2026):** **`BaseLayout.astro`** now defaults **`transparentHeader`**, **`dataHomeLoadIntro`**, and **dark `#050505`** canvas / `theme-color` on **all** routes; **`initHomePreScroll`** ships from the layout. **`data-home-load-intro`** still gates **load choreography** selectors in **`index.astro`** (home only). Locked narrative: **`documentation/design-system/assumptions.md` → “Canonical decisions (locked)”** and **`docs/design-system/layout-rules.md` → “Site shell defaults”.** Implementation note: **transparent header in code is `position: sticky`** site-wide; heuristics above remain valid when a template switches to **absolute** for max softness.

---

## 1. Hero Image & Layout

### 1.1 Hero container

- `section.hero`:
  - `min-height: 100vh; min-height: 100svh;`
  - Flex, aligned `flex-start`, with metrics anchored near the bottom via `--hero-wave-strip-height`.
  - Above `820px`, horizontal overflow is clipped and vertical overflow is clipped or `clip` when supported:
    - `overflow-x: hidden;`
    - `overflow-y: hidden;`
    - `@supports (overflow: clip) { .hero { overflow-y: clip; } }`
  - At `max-width: 820px`, `.hero` is `overflow-x: clip`, `overflow-y: visible`, and `z-index: 1`. Browsers without `overflow: clip` use `overflow-x: hidden` and `overflow-y: hidden` at that breakpoint. Phone junction detail is in `documentation/exercise.001.md`.

### 1.2 iOS safe-area behavior (top edge)

Goal: avoid the feeling of a “navy banner” at the very top of the display on iPhone/iPad.

We tried:

1. `html/body` scrollbar stabilization and CSS import ordering.
2. Removing hero scaling and limiting blur.
3. Extending the **hero and media** into the safe-area:

```css
@supports (padding-top: env(safe-area-inset-top)) {
  .hero {
    min-height: calc(100svh + env(safe-area-inset-top));
  }

  .hero__media {
    inset: calc(-1 * env(safe-area-inset-top)) 0 0 0;
  }
}
```

This makes the hero media extend upward into the safe area, but the **Safari browser chrome** can still draw its own color above the content.

### 1.3 Hero scrims (current; replaces old `.hero::before`)

Safari’s browser bar still samples page color; softness is handled on **hero-owned** layers in **`index.astro`** today:

- **`.hero__media`** — charcoal **vertical** placeholder ramp behind the image while it loads (so the top is not raw `#050505` canvas).
- **`.hero__scrim`** — stacked **gradients** over the image: a **vertical** vignette for type/metrics legibility, plus an **optional horizontal** darken when the frame is asymmetric or one-sided bright (see **`documentation/design-system/design.md` → Gradients & hero scrims**). There is **no** separate `.hero::before` feather in current code; **`.hero__media::before`** is explicitly `content: none` (“no dedicated header feather overlay”).

### 1.4 Hero media & image

- `.hero__media`:
  - `position: absolute`; top is `calc(-1 * env(safe-area-inset-top, 0px))`, other edges `0`; `overflow: hidden; isolation: isolate;`
  - Background is a dark vertical gradient:
    - `background: linear-gradient(180deg, #1c1e22 0%, #141518 14%, #101114 38%, #0b0c0e 100%);`
  - Earlier we experimented with a **fallback background image** behind the PNG, but removed it because it caused a “restretch” / jitter on load.

- `.hero__img`:
  - `object-fit: cover`; default `object-position: 46% top` (phone intro crop is `50% top`).
  - Static `scale()` is still applied: desktop `1.075`; on `html[data-home-load-intro]` at `max-width: 820px`, `scale(var(--hero-phone-cover-scale))` with `--hero-phone-cover-scale: 1.092`.
  - Load keyframes do not animate scale. `.hero__media` intro `transform` is `none`.

---

## 2. Load Choreography / Animations

### 2.1 Hero image intro

We settled on a **simple blur + brightness + opacity ease-in**. The keyframes do not scale (static cover `scale()` on `.hero__img` is separate; see §1.4):

```css
@keyframes homeHeroImgIntro {
  from {
    opacity: 0.25;
    filter: blur(5px) brightness(0.55);
  }

  to {
    opacity: 1;
    filter: blur(0) brightness(1);
  }
}

html[data-home-load-intro] .hero__img {
  opacity: 0.25;
  filter: blur(5px) brightness(0.55);
  animation: homeHeroImgIntro 2.1s cubic-bezier(0.25, 0.1, 0.25, 1) 0s forwards;
}
```

Key decisions:
- Intro keyframes do not scale (the old `homeHeroMediaDescale` animation is gone). Static cover `scale()` on `.hero__img` is still in the stylesheet.
- Blur is modest (5px) and brightness comes from 0.55 → 1.
- Duration is relatively long (2.1s) for a calm, luxury feel.

### 2.2 Headline, domains, metrics, header timing

Sequence is controlled with `html[data-home-load-intro]` selectors:

```css
/* Headline parts: “One standard.” / “Multiple domains.” */
html[data-home-load-intro] .hero-load-headline__part {
  display: inline-block;
  opacity: 0;
  transform: translateY(22px);
}

/* t ≈ 0.25s */
html[data-home-load-intro] .hero-load-headline__part--1 {
  animation: homeWordRise 0.75s cubic-bezier(0.25, 0.1, 0.25, 1) 0.25s forwards;
}

/* t ≈ 1.0s */
html[data-home-load-intro] .hero-load-headline__part--2 {
  animation: homeWordRise 0.75s cubic-bezier(0.25, 0.1, 0.25, 1) 1s forwards;
}

/* t ≈ 1.5s – domain links */
html[data-home-load-intro] .hero__domain-links {
  opacity: 0;
  animation: homeFadeOnly 0.62s cubic-bezier(0.25, 0.1, 0.25, 1) 1.5s forwards;
}

/* t ≈ 1.5s – metrics bar rise */
html[data-home-load-intro] .hero__metrics-inner {
  opacity: 0;
  transform: translate3d(0, calc(-1cm + 12px), 0);
  animation: homeStatRise 0.62s cubic-bezier(0.25, 0.1, 0.25, 1) 1.5s forwards;
}

/* t ≈ 1.5s – transparent header fade-in */
html[data-home-load-intro] .site-header--transparent {
  opacity: 0;
  animation: homeFadeOnly 0.62s cubic-bezier(0.25, 0.1, 0.25, 1) 1.5s forwards;
}
```

- **Ease**: all these now use the gentler `cubic-bezier(0.25, 0.1, 0.25, 1)` instead of a snappier overshoot, per your “calmer, more luxury” direction.
- Overlap:
  - Hero blur/brightness runs for 2.1s.
  - First word begins at 0.25s (intentionally overlapping the photo’s ease-in).
  - Domains and metrics begin together at 1.5s.
  - Header/nav fades with the domain links and metrics, at 1.5s.

---

## 3. Metrics Layout & Typography

### 3.1 Base desktop/tablet layout

- `.hero__metrics`:
  - Absolutely positioned band near the bottom of the hero, centered, with a fixed height via `--hero-wave-strip-height`.
- `.hero__metrics-inner`:
  - Default is a **3-column grid**:

```css
.hero__metrics-inner {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: stretch;
  gap: 0;
  width: 100%;
  max-width: 56rem;
  padding-inline: var(--space-sm);
  padding-bottom: 0.4rem;
  transform: translate3d(0, -1cm, 0);
}

.hero__metric {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 0.35rem 0.4rem 0.45rem;
  border-right: 1px solid rgba(255, 255, 255, 0.12);
}

.hero__metric:last-child {
  border-right: none;
}
```

- Small-screen tweak at `max-width: 639px` adds a bit of padding adjustment, but keeps the grid.

### 3.2 Mobile portrait layout (one-per-row, with dividers)

For `@media (max-width: 820px) and (orientation: portrait)`:

- Switch to stacked, **one-per-row** metrics.
- Use short, centered divider lines between metrics.

Key rules:

```css
@media (max-width: 820px) and (orientation: portrait) {
  .hero {
    --hero-wave-strip-height: clamp(13.5rem, 42vw, 17.5rem);
  }

  .hero__metrics {
    bottom: clamp(5.4rem, 12vmin, 7.25rem);
    padding-bottom: 0;
  }

  .hero__metrics-inner {
    grid-template-columns: 1fr;
    gap: 0.95rem;
    max-width: 21rem;
    padding-bottom: 0.15rem;
  }

  .hero__metric {
    position: relative;
    border-right: none;
    border-bottom: none;
    padding: 0.48rem 0.25rem 0.52rem;
  }

  .hero__metric::after {
    content: '';
    position: absolute;
    left: 50%;
    bottom: -0.48rem;
    width: min(70%, 14.5rem);
    transform: translateX(-50%);
    border-bottom: 1px solid rgba(255, 255, 255, 0.16);
  }

  .hero__metric:last-child {
    padding-bottom: 0.05rem;
  }

  .hero__metric:last-child::after {
    content: none;
  }

  /* Extra space between numeric value and label for count rows */
  .hero__metric[data-count-row] {
    gap: 0.44rem;
  }

  /* Larger portrait font sizes */
  .hero__metric-value {
    font-size: 2.1rem;
    line-height: 1.02;
  }

  .hero__metric-value--text {
    font-size: 1.5rem;
    line-height: 1.1;
  }

  .hero__metric-label {
    font-size: 1.1rem;
    line-height: 1.22;
    letter-spacing: 0.06em;
  }
}
```

### 3.3 Global metric typography (all breakpoints)

We scaled up the **base** clamps so every layout (desktop/tablet/landscape/mobile) benefits from larger metrics:

```css
.hero__metric-value {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: clamp(1.4rem, 3.6vw, 2.05rem);
  /* ... */
}

.hero__metric-value--text {
  font-family: var(--font-hero);
  font-size: clamp(1.15rem, 2.7vw, 1.5rem);
}

.hero__metric-label {
  font-family: var(--font-ui);
  font-size: clamp(0.8rem, 1.6vw, 1.03rem);
  letter-spacing: 0.09em;
  text-transform: uppercase;
}
```

Combined with the portrait overrides above, the metrics now have more presence everywhere, especially on mobile.

---

## 4. Scroll / Chrome / FOUC Issues

Key changes to combat scroll “flash” and layout jitter:

### 4.1 Global scroll behavior & hidden scrollbar

In `global.css`:

```css
html {
  overflow-y: scroll;
  overflow-x: hidden;
  scrollbar-width: none;
  scroll-behavior: smooth;
  background: var(--color-navy);
}

html::-webkit-scrollbar {
  display: none;
}

body {
  margin: 0;
  min-height: 100vh;
  font-family: var(--font-ui);
  background: var(--color-navy);
}
```

In `<head>` (inline critical style from `BaseLayout.astro`), we mirrored this behavior to avoid a first-paint mismatch. Current `global.css` still uses `overflow-y: scroll` and a hidden scrollbar; the page background is `var(--page-canvas, var(--color-navy))`, and the home canvas is `#050505`.

### 4.2 Mobile browser chrome color

We added `themeColor` support in `BaseLayout` and set the homepage to a sky-like blue:

```astro
interface Props {
  title: string;
  description?: string;
  transparentHeader?: boolean;
  dataHomeLoadIntro?: boolean;
  /** Browser chrome color on mobile (Safari/Chrome UI bars). */
  themeColor?: string;
}

const {
  title,
  description = SITE.description,
  transparentHeader = false,
  dataHomeLoadIntro = false,
  themeColor = '#102135',
} = Astro.props;
```

```astro
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="theme-color" content={themeColor} />
```

Homepage usage:

```astro
<BaseLayout
  title={SITE.shortName}
  transparentHeader={true}
  dataHomeLoadIntro={true}
  themeColor="#7ea8c0"
/>
```

This tells iOS/Android to tint the browser UI bars to a color sampled from the hero rather than the default navy page background.

That sky sample is the Apr 2026 experiment. Shipped shell (addendum above): default `theme-color` and canvas are `#050505`, and `transparentHeader` is on. The homepage does not pass `themeColor="#7ea8c0"`.

---

## 5. Files Touched

- `src/pages/index.astro`
  - Hero markup, hero image, scrim, metrics band, domains, and CTA markup.
  - Hero CSS: layout, animations, iOS safe-area, top feather.
  - Metrics CSS: base grid, mobile portrait stacked behavior, spacing, dividers, typography.
  - Load choreography keyframes and `html[data-home-load-intro]` timing.
  - **Domains (current; motion from Apr 2026 rev. 3):** **Two tall chapters** on the **`index-atmos`** canvas (no sticky card shell) — **`#marine` / `#aviation`**. Rev. 3 shipped a third **`#automotive`** chapter; that chapter, route, and collage are gone (archive in **`documentation/exercise.001.md`**). **`domains-drift.ts`**: per-band **`[data-drifts-in]`** → **`.drifts-in--visible`**, **`[data-drift-scrub]`** exit fade/darken via **`--drift-exit`**, **Rellax** on **`.domains-drift .rellax`**, **`/#…`** → **`scrollIntoView`**, **`data-spine-active`** only in **central viewport** band (cleared when domains off-screen). **Scoped CSS:** entry **reveal-up** on **`.domains-band__layout`** (**`opacity`** + **`translateY(15%)`→0** (upward), **1.5s** **`ease`**, one-shot); disabled under **`prefers-reduced-motion: reduce`**. **Desktop ≥860px:** **staggered** two-column layout — shared **figure-then-copy** DOM; Aviation uses **`domains-band--flip`** (**RTL** on **`.domains-band__layout`**, **`ltr`** on fig + text) for **copy | figure** without per-domain pose blocks. **Spine:** **`a.domains-spine__link`** **`align-self: center`** desktop; **`≤719px`** spine hidden, **`.domains-band__eyebrow`** (Marine / Aviation) above each **`h3`**; **rhythm** tokens (**`--domains-chapter-pad-y`**, **`--domains-row-gap`**, etc.); **no** drift **radial** / **wash** layers. **Explore** links are **text-only** **`card-domain--mini`**. **`documentation/exercise.001.md`** holds the current two-domain row plus the rev. 2 → rev. 3 archive.
- `src/scripts/domains-drift.ts`
  - Rellax init, intersection reveal, exit scrub, hash navigation. **View Transitions do not fire `pagehide` and do not re-run this module.** `armDomainsDrift()` keeps a single `astro:page-load` listener: it disposes on `astro:before-swap` / `pagehide` and builds a fresh scroll listener, observers, and one Rellax instance when `.domains-drift` is in the document. `src/scripts/rellax-mount.ts` finishes Rellax teardown (the library’s `destroy()` leaves parked scroll/resize/touch listeners behind). The same mount is used by `marine-page-rellax.ts`, which also disposes on `astro:before-swap`.
- `src/scripts/domain-reveal.ts`
  - Abyss / card reveal observers, same single `astro:page-load` + `astro:before-swap` contract (homepage drift bands do not use these selectors today).
- `src/scripts/flowbite-carousel.ts`
  - Carousel timers and the `visibilitychange` listener are cleared on `astro:before-swap`, then started again on `astro:page-load`, so marine/aviation visits do not stack them.
- `src/scripts/hero-metrics.ts`
  - Count-up starts `METRICS_COUNT_START_AFTER_LOAD_MS` (`1700`ms) after load, matching the stat-bar rise. It is cancelled on swap and scheduled again when homepage metrics exist, so a client-side return does not leave the numbers stuck at `0` or stack rAF ticks.
- `src/scripts/domain-cards.ts`
  - Overlay primary link label is taken from **`.card-domain__cta`** text (e.g. “A closer look”) instead of a hardcoded “Explore”.
- `src/layouts/BaseLayout.astro`
  - Critical inline scroll/overflow CSS.
  - `dataHomeLoadIntro` → `data-home-load-intro` attribute on `<html>`.
  - `themeColor` prop and `<meta name="theme-color">`.

---

## 6. Open Questions / Future Tweaks

If you or a future assistant revisit this:

- **Top Safari bar**:
  - See **Addendum** above: prefer **hero + absolute transparent header** compositing; do not assume **`theme-color`** or **`html`/`body` sky gradients** replace that. Any remaining strip is partly **system** UI; tune **scrim** and **media placeholder**, not endless meta/CSS split experiments.

- **Timing feel**:
  - You might want to micro-adjust the delays (e.g., `domains` + `metrics` starting slightly later or earlier, or making the hero ease-in even more subtle by lowering blur or starting opacity higher than `0.25`).

- **Metrics portrait layout**:
  - Currently one-per-row with centered dividers and enlarged typography.  
  - If it ever feels too heavy, reduce font sizes slightly or ease the gap value `0.95rem`.

---

This doc should give a future assistant or yourself everything needed to understand and further tweak the homepage hero behavior, typography, and chrome handling without rereading the entire chat.

---

## 7. Homepage image srcsets (current)

`src/pages/index.astro` serves the homepage photos through `astro:assets` `getImage`. Style blocks and image behavior (crop, scale, `decoding`) are unchanged.

- **Hero** WebP: `HERO_WIDTHS` `[960, 1400, 1800, 2016]`, quality **86**, `HERO_SIZES` `(max-width: 820px) 148vw, 120vw`. The hero `<img>` stays `decoding="sync"` and `fetchpriority="high"`.
- **Plates** WebP: widths **400 / 560 / 720 / 960**, quality **84**, sizes `(max-width: 859px) 46vw, 260px`.
- **Floats** WebP: widths **280 / 420 / 560 / 720**, quality **84**, sizes `(max-width: 859px) 37vw, 216px`.
- **Aviation expand** WebP: widths **640 / 960 / 1280 / 1680**, quality **84**, sizes `100vw`.
- **`og:image`**: width **1600**, JPEG, quality **82**.
- Originals **`yacht6`**, **`yacht1`**, **`yacht2`**, and **`jet-2`** are not copied to `dist`. After `getImage`, the page drops each file from the private `globalThis.astroAsset.referencedImages` set (`astroAsset.referencedImages.delete`). That private hook may break on an Astro upgrade. The **`jethero3`** original stays, because **`/aviation`** still uses it.

