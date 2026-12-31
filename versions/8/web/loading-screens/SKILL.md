---
name: loading-screens
description: >-
  Chooses and supplies a loading state: 10 original single-file screens (skeleton, progress ring, liquid fill, AI
  chat dot wave, morphing blob, waiting mini-game, rocket launch, text scramble, orbit, curtain reveal) with a
  gallery page. Pick by wait time, copy into the project, connect real progress, recolour with CSS variables, keep
  it accessible. Use when a page or app needs a loader, skeleton, splash or progress screen. Not for the page layout
  itself (use web-ui-kit).
  (載入畫面、骨架屏、進度條、圓環進度、讀取中、等待動畫、loading)
---

# loading-screens: 10 original single-file loading patterns

Goal: the user always knows that something is happening, and never sees a loader that was not needed. The set is 10 HTML/CSS/JS screens without dependencies. They share one calm look (light paper ground, rounded card, one accent colour) and have `prefers-reduced-motion` and ARIA support built in. `index.html` is the gallery.

## Scale it

- A button or a small data area: use the project's own spinner or placeholder; you do not need this set.
- A page, a long task or a first load: choose from the table below.

## 1. Pick the screen by wait time

Do not add a loading screen everywhere. The length of the wait, and whether progress can be measured, decide the pattern:

| Expected wait | Use | Files | Why |
|---|---|---|---|
| **Under 1 second** | **None** | none | A flash of a spinner or skeleton feels slower than letting the content appear. Delay any loader by 200–300 ms before showing it |
| **1–3 seconds** | Inline typing dots or a compact progress ring | `04-dot-wave.html`, `02-progress-ring.html` | A full takeover is jarring for such a short wait. Keep the user in context (chat bubble, or a small ring with a percentage) |
| **Unknown duration** | Layout placeholder or a calm loop | `01-skeleton.html`, `09-orbit.html`, `05-morphing-blob.html` | `01-skeleton` when the final layout is known (feeds, cards, articles), which prevents layout shift; `09-orbit` for syncing several services; `05-morphing-blob` for generative or creative waits |
| **3–10 seconds, measurable or with milestones** | Expressive progress or transition | `03-liquid-fill.html`, `07-rocket-launch.html`, `08-text-scramble.html`, `10-curtain-reveal.html` | Real progress or step texts with motion that rewards the wait: packaging (`03`), deployments (`07`), technical analysis (`08`), full-page preload (`10`) |
| **Over 10 seconds** | Interactive distraction, or progress with clear stage texts | `06-mini-game.html`, `02-progress-ring.html` with stage text | A long wait needs something to do (`06` ends by itself on completion), or visible stages with estimated progress, so that the app never looks frozen |

## 2. Included files

Open `index.html` in a browser to see all 10 screens side by side, test accent colours, and trigger `complete()` and `reset()`.

- `screens/01-skeleton.html`: skeleton placeholder with a shimmer, revealed without a jump.
- `screens/02-progress-ring.html`: circular SVG progress ring with a percentage in fixed-width digits.
- `screens/03-liquid-fill.html`: vessel with rising liquid and two surface waves.
- `screens/04-dot-wave.html`: wave of five coloured dots inside an AI chat reply (user bubble `Name my app?` and an AI avatar).
- `screens/05-morphing-blob.html`: morphing gradient droplet with a static progress bar.
- `screens/06-mini-game.html`: jump-over-obstacles game for keyboard and touch (`Space` / `ArrowUp`) that ends when loading reaches 100%.
- `screens/07-rocket-launch.html`: T-3 countdown, ignition rumble, and liftoff on completion.
- `screens/08-text-scramble.html`: status text that decodes character by character, in step with progress.
- `screens/09-orbit.html`: satellites on concentric orbits for a sync of unknown length.
- `screens/10-curtain-reveal.html`: pleated curtains that slide open when preloading finishes.

## 3. Copy into a project and connect real progress

Each file in `screens/` stands alone. A header block names its purpose, CSS variables and JS functions.

1. **Copy what you need.** Use the whole HTML file as an iframe or splash route, or lift its `<style>`, `<main class="card">` and `<script>` into your component. When you embed it in an existing app, scope the CSS selectors to a wrapper class.
2. **Replace the demo texts.** The sample labels inside the screens are Traditional Chinese. Write them in the language of the app, set `lang` to match, and remove the demo button (replay, simulate). The default labels inside the script need changing too, not only those in the markup.
3. **Connect progress through `window.LoadingScreen`.** Every screen has the same three methods, and stops its demo loop as soon as you call `setProgress` or `complete`:

```js
LoadingScreen.setProgress(42, "Uploading assets");
LoadingScreen.complete("Ready");
LoadingScreen.reset();
```

4. **Add a delay before showing it.** Wrap the activation in a timeout of about 250 ms, so that a fast response never makes a loading screen flicker.
5. **Handle failure yourself.** There is no `fail` method. On an error or a timeout, replace the screen with a message and a retry button; a loader that runs forever is worse than an error.

Show only progress that is real. If you cannot measure it, use a pattern from the "unknown duration" row.

## 4. Recolour with CSS variables

Every screen takes its colours from `:root`. Never hard-code hex values inside component rules. Override these to match the host project:

```css
:root {
  --bg: #f6f3ec;
  --card: #fffdf9;
  --ink: #1e242b;
  --muted: #5a6472;
  --border: #e5ded1;
  --accent: #2563eb;
}
```

`--bg` is the outer ground, `--card` the card surface, `--ink` the main text (contrast at least 4.5:1), `--muted` the secondary text, `--border` the hairline border and `--accent` the single accent colour.

Extra variables are listed at the top of each file, for example `--dot-1` to `--dot-5` in `04-dot-wave.html`, `--accent-2` in `05-morphing-blob.html`, `--obstacle` in `06-mini-game.html` and `--flame` in `07-rocket-launch.html`. Avoid violet or lavender accents unless the host brand requires them.

## 5. Accessibility to keep

- **Reduced motion:** under `prefers-reduced-motion: reduce` every continuous animation stops, `06-mini-game` hides the moving canvas and shows static progress, and `08-text-scramble` prints plain status text without flickering glyphs. Never remove that `@media` block.
- **Screen readers:** keep `aria-busy="true"` on the container while loading, and switch it to `"false"` on completion. Keep `aria-live="polite"` on status updates. Keep `role="progressbar"` with `aria-valuemin="0"`, `aria-valuemax="100"` and an updated `aria-valuenow`, or `role="status"` for a chat indicator without a value.
- **Decoration:** animated shapes, dots, SVGs and canvases without a function carry `aria-hidden="true"`, so that screen readers announce the status and not the noise.
- **Keyboard and touch:** controls (Jump in `06-mini-game`, retry, cancel) can be reached with `Tab`, show a visible `:focus-visible` outline, react to `Space`, `Enter` or `ArrowUp` where that fits, and are at least 44x44 px.
- **Contrast:** after recolouring, text and active progress indicators keep at least 4.5:1 against `--card` and `--bg`.

## Before saying done

- [ ] The screen fits the measured or expected wait, and a response under 250 ms shows no loader.
- [ ] Progress comes from the real task; the demo loop, demo button and demo texts are gone.
- [ ] Success, failure and timeout were each triggered once and looked at.
- [ ] The page was checked with reduced motion on, and by keyboard if it has controls.
