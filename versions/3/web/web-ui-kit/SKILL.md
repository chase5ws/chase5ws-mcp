---
name: web-ui-kit
description: >-
  Web page build kit (loaded for any web page work): Bootstrap 5.3 + Bootstrap Icons (+ jQuery 4 only
  where it helps) with pinned CDN links and SRI hashes, one theme file of design
  tokens, page layouts, component rules, states, accessibility and a screenshot
  check, so every site looks consistent and well designed. Use for any web page,
  admin panel, landing page or HTML tool (網頁、網站、前端、後台、Bootstrap、
  jQuery、RWD、HTML).
---

# web-ui-kit

Goal: every page built for the user looks designed, not default, and every site shares the same structure. Pair with `oop-design` for the JavaScript.

## 0. Pick the stack (first match wins)

1. The repo already uses a UI stack (React/Next + Tailwind, Vue, Svelte, an existing CSS system) → keep it; apply sections 3–7 (tokens, layout, states, a11y, check) in that stack. Never add Bootstrap next to Tailwind.
2. Plain HTML, server-rendered pages (Express/EJS, Django/Jinja, PHP), admin panels, internal tools, Chrome extension pages, single-file tools → **Bootstrap 5.3 + Bootstrap Icons**, no build step.
3. jQuery only when the page already uses it, or a needed plugin requires it (DataTables, Select2). Bootstrap 5 does not need jQuery; new code uses plain `document.querySelector` / `fetch`.

A bold one-off visual direction (portfolio, campaign page) may leave the kit's look, but keeps sections 3–7. For waiting states use `loading-screens`.

## 1. Pinned CDN links (verified 2026-12-20 from the npm packages; SRI = sha384 of the exact file)

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.9/dist/css/bootstrap.min.css"
      integrity="sha384-yEPZ7jP9S0QKiUQ0m3jjsO4ProIW7wvR9gXkI7JOGa2XVsw53Yke2bsdkBbjmmiX" crossorigin="anonymous">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.13.2/font/bootstrap-icons.min.css"
      integrity="sha384-nWN3KqaaVcbEsCjLSV+2jMjh62Iny/+mN3srM8TZeM8N6aj7eDl5wwYggjAJ4/sJ" crossorigin="anonymous">
<link rel="stylesheet" href="/css/theme.css">
...
<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.9/dist/js/bootstrap.bundle.min.js"
        integrity="sha384-WyOxWvTyr1QaMPfiPJSv76iReVthorl5uWlFtZPyK0IEB0hGzo9y5Bp9mYanr8Bu" crossorigin="anonymous"></script>
<!-- only if needed -->
<script src="https://cdn.jsdelivr.net/npm/jquery@4.1.0/dist/jquery.min.js"
        integrity="sha384-UGSi5euAzE1p4sK41+yKs3vtdPcidmaW6fY2NUITZkjIPyMVUUYB/BV4A5Oa8uu2" crossorigin="anonymous"></script>
<script type="module" src="/js/app.js"></script>
```

- Changing a version: recompute the hash from the file (`npm pack bootstrap@X`, then `openssl dgst -sha384 -binary file | openssl base64 -A`); never type a hash from memory.
- A site with a strict CSP or no outside CDN (Chrome extension MV3, offline tool): `npm install bootstrap bootstrap-icons` and copy `dist/` files into the project; same versions.
- jQuery 4 removed old helpers (`$.trim`, `$.isArray`, `$.parseJSON`, `$.isFunction`, `$.type`, `$.now`): use the native equivalents. Code written for jQuery 3 plugins: test them or pin `jquery@3.7.1` with its own verified hash.

## 2. Page skeleton

```html
<!doctype html>
<html lang="zh-Hant" data-bs-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>頁面名稱 · 網站名稱</title>
  <meta name="description" content="一句話說明這頁">
  <link rel="icon" href="/favicon.ico?v=YYYYMMDD">  <!-- bump ?v= whenever the icon file changes -->
  ...CSS links...
</head>
<body class="d-flex flex-column min-vh-100">
  <a class="visually-hidden-focusable" href="#main">跳到主要內容</a>
  <header>...navbar...</header>
  <main id="main" class="flex-grow-1 py-4"><div class="container">...</div></main>
  <footer class="border-top py-3 small text-body-secondary">...</footer>
  ...JS...
</body>
</html>
```

## 3. One theme file (`css/theme.css`): tokens, not one-off colours

```css
:root, [data-bs-theme="light"] {
  --brand: #0057d9;            /* one accent; change per project */
  --brand-ink: #ffffff;
  --bs-body-font-family: "Inter", "Noto Sans TC", system-ui, -apple-system, "Segoe UI", "Microsoft JhengHei", sans-serif;
  --bs-body-color: #0b1220;
  --bs-body-bg: #ffffff;
  --bs-secondary-color: #475569;
  --bs-border-color: #e2e8f0;
  --bs-border-radius: .625rem;
  --bs-link-color-rgb: 0, 87, 217;
  --bs-link-hover-color-rgb: 0, 64, 160;
  --bs-primary: var(--brand);
  --bs-primary-rgb: 0, 87, 217;
}
[data-bs-theme="dark"] { --bs-body-bg: #0b1220; --bs-body-color: #e5e7eb; --bs-border-color: #1f2937; }
.btn-primary { --bs-btn-bg: var(--brand); --bs-btn-border-color: var(--brand); --bs-btn-hover-bg: #0046b0;
  --bs-btn-hover-border-color: #0046b0; --bs-btn-active-bg: #003a92; --bs-btn-color: var(--brand-ink); }
```

- Bootstrap's `.btn-primary`, `.bg-primary` etc. are compiled from Sass; setting `--bs-primary` alone does not recolour buttons. Override the component variables as above, or build Bootstrap from Sass (`$primary`) when the project has a build step.
- No hard-coded colours, sizes or fonts in pages or inline styles; add a token instead. Same `theme.css` structure in every site; only the token values change.
- Dark mode via `data-bs-theme="dark"` on `<html>`; respect `prefers-color-scheme` when the site offers a toggle.

## 4. Design rules (what makes it look designed)

- **Spacing**: only Bootstrap's scale (`p-2`…`p-5`, `gap-3`); sections `py-5`, cards `p-4`, form groups `mb-3`. Consistent vertical rhythm beats decoration.
- **Type**: one font family (+ mono for code); page title `h1`/`display-6` once per page, section `h2`/`h5`; body 16px; line length ≤ 75 characters (`col-lg-8` or `max-width: 70ch` for text).
- **Colour**: one brand accent + neutrals; semantic colours only for meaning (success/danger/warning). Text contrast ≥ 4.5:1.
- **Layout**: `container` (or `container-xl`), grid `row g-4` + `col-12 col-md-6 col-lg-4`; mobile first; no fixed pixel widths on content.
- **Components**: cards with `border-0 shadow-sm` or `border` (pick one per site), buttons: one primary per view, others `btn-outline-secondary`/`btn-link`; icons from Bootstrap Icons with `aria-hidden="true"` and a text label.
- **Admin pages**: sidebar or top navbar + breadcrumb, page header row (title left, primary action right), filters above tables, `table table-hover align-middle` in `.table-responsive`, pagination, empty state.
- **Forms**: `form-label` above every field, `form-text` help, `needs-validation` with `novalidate` + server-side checks, `invalid-feedback` messages in plain language, disabled + spinner on submit.
- **States**: every data view has loading (`placeholder-glow` or spinner), empty (icon + one line + action), error (alert with retry), success (toast). Design them, do not leave blank areas.
- Avoid: default-looking pages with no spacing, stacked alerts, more than two button styles in one row, centred long paragraphs, carousels for content, icons without labels.

## 5. JavaScript structure (with `oop-design`)

- `js/app.js` is the composition root: reads `data-*` config, creates components through a registry factory, starts them.
- One component per file (`js/components/table-filter.js`), each a class with `constructor(el, deps)`, `mount()`, `destroy()`, registered as `registerComponent("table-filter", (el, deps) => new TableFilter(el, deps))`. Markup opts in with `data-component="table-filter"`; `app.js` does `document.querySelectorAll("[data-component]").forEach(el => createComponent(el.dataset.component, el, deps).mount())`.
- API calls go through one `js/api.js` client (base URL, JSON, error → `ApiError`), never `fetch` scattered in components.
- Bootstrap JS: create instances with `bootstrap.Modal.getOrCreateInstance(el)`; never mix data-attribute and JS control of the same widget.
- With jQuery: same component classes, `$(el)` inside the class; event delegation (`$(root).on("click", "[data-action]", ...)`), no inline `onclick`.
- Escape all user text inserted as HTML (`textContent`, or a small `escapeHtml`); never `innerHTML` with unescaped data.

## 6. Accessibility

`lang` set; one `h1`; headings in order; labels for every input; buttons are `<button>`, links are `<a href>`; focus visible; touch targets ≥ 44px; images have `alt`; modals have `aria-labelledby`; colour is never the only signal.

## 7. Check before saying done

1. Open the page locally and screenshot at 375, 768 and 1280 px wide (Playwright); look at each: no horizontal scroll, no overlapping or cut-off text, states visible.
2. Browser console: no errors, no failed requests (SRI mismatch shows here).
3. Lighthouse or axe if available: accessibility ≥ 90; report the score or say it was not run.
4. Report: stack chosen and why (section 0), files, screenshots checked, what was not verified.
