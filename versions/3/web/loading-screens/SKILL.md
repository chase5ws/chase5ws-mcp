---
name: loading-screens
description: >-
  10 種原創單檔載入畫面（骨架屏、圓環進度、液體波浪、AI 對話五點波浪、變形漸層水滴、
  等待小遊戲、火箭倒數升空、文字亂碼解碼、軌道公轉、布幕揭露）與畫廊預覽頁：
  依等待時間選對款式、複製進專案接真實進度、用 CSS 變數換色並符合無障礙規範。
---

# Loading Screens — 10 Original Single-File Loading Patterns

A set of 10 zero-dependency, single-file HTML/CSS/JS loading screens sharing one calm visual grammar (light paper ground, rounded card, one accent colour, built-in `prefers-reduced-motion` and ARIA support), plus a gallery page at `index.html`. Talk to the user in their own language.

## 1. Pick the right screen by wait time

Do not add a loading screen everywhere. Wait duration and whether progress is measurable decide the pattern:

| Expected wait | Use | Files | Why |
|---|---|---|---|
| **< 1 second** | **None** | — | A flash of spinner or skeleton feels slower than rendering nothing and letting content appear directly. Delay any loader by 200–300 ms before showing it. |
| **1–3 seconds** | Inline typing / compact determinate progress | `04-dot-wave.html`, `02-progress-ring.html` | Fast enough that a full takeover is jarring. Keep the user in context (chat bubble or compact ring with percentage). |
| **Unknown duration** | Layout placeholder or calm ambient loop | `01-skeleton.html`, `09-orbit.html`, `05-morphing-blob.html` | Use `01-skeleton` when final layout shape is known (feeds, cards, articles) to prevent CLS; use `09-orbit` for multi-service sync; use `05-morphing-blob` for generative or creative waits. |
| **3–10 seconds (determinate or milestone)** | Expressive progress / transition | `03-liquid-fill.html`, `07-rocket-launch.html`, `08-text-scramble.html`, `10-curtain-reveal.html` | Pair real progress or step copy with motion that rewards the wait: packaging (`03`), deployments (`07`), technical analysis (`08`), or full-page preload handoff (`10`). |
| **> 10 seconds** | Interactive distraction or progress + clear stage copy | `06-mini-game.html`, `02-progress-ring.html` + stage text | Long waits need either active engagement (`06-mini-game` auto-ends on completion) or transparent stage labels + estimated progress so the app never looks frozen. |

## 2. Included files

Open `index.html` in a browser to preview all 10 screens side by side, test accent colours, and trigger `complete()` / `reset()`.

- `screens/01-skeleton.html` — Skeleton shimmer placeholder with zero-jump reveal.
- `screens/02-progress-ring.html` — SVG circular progress ring with tabular percentage.
- `screens/03-liquid-fill.html` — Rising liquid vessel with dual surface waves.
- `screens/04-dot-wave.html` — Five-dot colour wave inside an AI chat reply context (`Name my app?` user bubble + AI avatar).
- `screens/05-morphing-blob.html` — Organic morphing gradient droplet with static progress bar.
- `screens/06-mini-game.html` — Keyboard/tap obstacle-jumper mini-game (`Space` / `ArrowUp`) that automatically finishes when loading reaches 100%.
- `screens/07-rocket-launch.html` — T-3 countdown rocket with ignition rumble and liftoff on completion.
- `screens/08-text-scramble.html` — Character-decoding status display synced to progress steps.
- `screens/09-orbit.html` — Concentric orbital satellites for unknown-length multi-node sync.
- `screens/10-curtain-reveal.html` — Split pleated curtains that slide open when preloading finishes.

## 3. Copy into a project and wire real progress

Each file in `screens/` is self-contained with a header block noting its purpose, CSS variables, and JS hooks.

1. **Copy what you need:** drop the whole HTML file in as an iframe/splash route, or lift its `<style>`, `<main class="card">`, and `<script>` block into your component (scope CSS selectors to a wrapper class if embedding inside an existing app).
2. **Wire real progress via `window.LoadingScreen`:** every screen exposes the same three methods and automatically stops its built-in demo loop as soon as you call `setProgress` or `complete`:

```js
LoadingScreen.setProgress(42, "Uploading assets");
LoadingScreen.complete("Ready");
LoadingScreen.reset();
```

3. **Add a show-delay guard:** wrap activation in a ~250 ms timeout so sub-second responses never flicker a loading screen.

## 4. Re-theming with CSS variables

Every screen derives its colours from `:root` tokens—never hard-code hex values inside component rules. Override these variables to match the host project:

```css
:root {
  --bg: #f6f3ec;      /* outer paper ground */
  --card: #fffdf9;    /* rounded card surface */
  --ink: #1e242b;     /* primary text (contrast >= 4.5:1) */
  --muted: #5a6472;   /* secondary text */
  --border: #e5ded1;  /* hairline border */
  --accent: #2563eb;  /* single primary accent */
}
```

Screen-specific tokens are documented at the top of each HTML file (for example `--dot-1`..`--dot-5` in `04-dot-wave.html`, `--accent-2` in `05-morphing-blob.html`, `--obstacle` in `06-mini-game.html`, `--flame` in `07-rocket-launch.html`). Avoid violet or lavender accents unless the host brand explicitly requires them.

## 5. Accessibility requirements

Keep these guarantees intact when adapting any screen into production:

- **Reduced motion (`prefers-reduced-motion: reduce`):** every continuous animation stops; `06-mini-game` hides the moving canvas and shows static progress; `08-text-scramble` skips flickering glyphs and prints plain status text. Never remove the `@media (prefers-reduced-motion: reduce)` block.
- **Screen readers:** keep `aria-busy="true"` on the container while loading and switch to `aria-busy="false"` on completion; keep `aria-live="polite"` on status updates; keep `role="progressbar"` with `aria-valuemin="0"`, `aria-valuemax="100"`, and updated `aria-valuenow` (or `role="status"` for indeterminate chat indicators).
- **Decorative visuals:** mark animated shapes, dots, SVGs, and canvases without interactive meaning as `aria-hidden="true"` so screen readers announce status rather than visual noise.
- **Keyboard & touch:** interactive controls (such as Jump in `06-mini-game` or retry/cancel buttons) must stay reachable via `Tab`, expose visible `:focus-visible` outlines, support `Space`/`Enter`/`ArrowUp` where relevant, and keep targets at least 44x44 px.
- **Contrast:** verify text and active progress indicators maintain at least 4.5:1 contrast against `--card` and `--bg` after re-theming.
