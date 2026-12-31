---
name: web-ui-kit
description: >-
  Builds web pages that look designed and stay consistent: Bootstrap 5.3 and Bootstrap Icons (jQuery 4 only where
  it helps) with pinned CDN links and SRI hashes, one theme file of design tokens, page layouts, component rules,
  states, accessibility and a screenshot check. Its rules also apply to React, Vue or Tailwind projects. Use for any
  web page, admin panel, landing page or HTML tool, new or restyled. Not for choosing a loader (use
  loading-screens) or for testing a finished page (use browser-qa).
  (網頁、網站、前端、後台、介面、版面、Bootstrap、jQuery、RWD)
---

# web-ui-kit: build a web page

Goal: every page looks designed, not default, and every site shares the same structure. Pair it with `oop-design` for the JavaScript.

## Scale it

- A small edit to an existing page: keep its stack and tokens, change the least, then do the checks in section 7 for the part you touched.
- A new page or site: go through all sections in order.

## 0. Pick the stack (first match wins)

1. The repo already uses a UI stack (React or Next with Tailwind, Vue, Svelte, its own CSS system): keep it, and apply sections 3–7 in that stack. Never add Bootstrap next to Tailwind.
2. Plain HTML, server-rendered pages (Express/EJS, Django/Jinja, PHP), admin panels, internal tools, Chrome extension pages, single-file tools: **Bootstrap 5.3 + Bootstrap Icons**, no build step.
3. jQuery only when the page already uses it or a needed plugin requires it (DataTables, Select2). Bootstrap 5 does not need jQuery; new code uses plain `document.querySelector` and `fetch`.

A bold one-off visual direction (portfolio, campaign page) may leave the kit's look but keeps sections 3–7. For waiting states use `loading-screens`.

## 1. Pinned CDN links

Verified on 2026-12-20 from the npm packages; each SRI value is the sha384 of the exact file. Leave the jQuery tag out unless the page needs it.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.9/dist/css/bootstrap.min.css"
      integrity="sha384-yEPZ7jP9S0QKiUQ0m3jjsO4ProIW7wvR9gXkI7JOGa2XVsw53Yke2bsdkBbjmmiX" crossorigin="anonymous">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.13.2/font/bootstrap-icons.min.css"
      integrity="sha384-nWN3KqaaVcbEsCjLSV+2jMjh62Iny/+mN3srM8TZeM8N6aj7eDl5wwYggjAJ4/sJ" crossorigin="anonymous">
<link rel="stylesheet" href="/css/theme.css">

<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.9/dist/js/bootstrap.bundle.min.js"
        integrity="sha384-WyOxWvTyr1QaMPfiPJSv76iReVthorl5uWlFtZPyK0IEB0hGzo9y5Bp9mYanr8Bu" crossorigin="anonymous"></script>
<script src="https://cdn.jsdelivr.net/npm/jquery@4.1.0/dist/jquery.min.js"
        integrity="sha384-UGSi5euAzE1p4sK41+yKs3vtdPcidmaW6fY2NUITZkjIPyMVUUYB/BV4A5Oa8uu2" crossorigin="anonymous"></script>
<script type="module" src="/js/app.js"></script>
```

- Changing a version: recompute the hash from the file (`npm pack bootstrap@X`, then `openssl dgst -sha384 -binary file | openssl base64 -A`). Never type a hash from memory.
- A site with a strict CSP or without outside CDNs (Chrome extension MV3, offline tool): `npm install bootstrap bootstrap-icons` and copy the `dist/` files into the project, same versions.
- jQuery 4 removed old helpers (`$.trim`, `$.isArray`, `$.parseJSON`, `$.isFunction`, `$.type`, `$.now`): use the native equivalents. Plugins written for jQuery 3: test them, or pin `jquery@3.7.1` with its own verified hash.

## 2. Page skeleton

Set `lang` to the language of the page (`zh-Hant` for Traditional Chinese) and write the title, description and skip link in that language. Put the CSS links from section 1 at the end of `head` and the scripts at the end of `body`. Change `?v=` whenever the icon file changes.

```html
<!doctype html>
<html lang="en" data-bs-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Page name · Site name</title>
  <meta name="description" content="One sentence about this page">
  <link rel="icon" href="/favicon.ico?v=YYYYMMDD">
</head>
<body class="d-flex flex-column min-vh-100">
  <a class="visually-hidden-focusable" href="#main">Skip to main content</a>
  <header></header>
  <main id="main" class="flex-grow-1 py-4"><div class="container"></div></main>
  <footer class="border-top py-3 small text-body-secondary"></footer>
</body>
</html>
```

## 3. One theme file: tokens, not one-off colours

In `css/theme.css`; `--brand` is the single accent and changes per project, together with the link, primary and button shades derived from it:

```css
:root, [data-bs-theme="light"] {
  --brand: #0057d9;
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

- Bootstrap's `.btn-primary`, `.bg-primary` and similar classes are compiled from Sass, so setting `--bs-primary` alone does not recolour buttons. Override the component variables as above, or build Bootstrap from Sass (`$primary`) when the project has a build step.
- No hard-coded colours, sizes or fonts in pages or inline styles; add a token instead. Every site uses the same `theme.css` structure, and only the values change.
- Dark mode is `data-bs-theme="dark"` on `<html>`. Respect `prefers-color-scheme` when the site offers a toggle.

## 4. Design rules

- **Spacing**: only Bootstrap's scale (`p-2` to `p-5`, `gap-3`); sections `py-5`, cards `p-4`, form groups `mb-3`. A steady vertical rhythm beats decoration.
- **Type**: one font family, plus a monospace font for code. Page title `h1` or `display-6` once per page; sections `h2` or `h5`; body 16px; lines of at most 75 characters (`col-lg-8`, or `max-width: 70ch` for text).
- **Colour**: one brand accent plus neutrals. Success, danger and warning colours only for that meaning.
- **Layout**: `container` or `container-xl`, grid `row g-4` with `col-12 col-md-6 col-lg-4`, mobile first, no fixed pixel widths on content.
- **Components**: cards with `border-0 shadow-sm` or with `border`, one of the two per site. One primary button per view, the others `btn-outline-secondary` or `btn-link`. Icons from Bootstrap Icons with `aria-hidden="true"` and a text label.
- **Admin pages**: sidebar or top navbar with breadcrumb; a header row with the title left and the primary action right; filters above the table; `table table-hover align-middle` inside `.table-responsive`; pagination; empty state.
- **Forms**: `form-label` above every field, `form-text` for help, `needs-validation` with `novalidate` plus server-side checks, `invalid-feedback` messages in plain language, button disabled with a spinner on submit.
- **States**: every data view has loading (`placeholder-glow` or a spinner), empty (icon, one line, one action), error (alert with retry) and success (toast), and "no permission" where roles exist. Design them; do not leave blank areas.
- **Content**: build with realistic text and data. Filler text hides wrapping and overflow problems.
- **Avoid**: default-looking pages with no spacing, stacked alerts, more than two button styles in one row, centred long paragraphs, carousels for content, icons without labels, and the usual machine-made look (purple gradients that no brand asked for, everything very round, a generic hero, equal cards for unequal content).

## 5. JavaScript structure (with `oop-design`)

- `js/app.js` is the composition root: it reads the `data-*` config, creates components through a registry factory, and starts them.
- One component per file (`js/components/table-filter.js`), each a class with `constructor(el, deps)`, `mount()` and `destroy()`, registered as `registerComponent("table-filter", (el, deps) => new TableFilter(el, deps))`. Markup opts in with `data-component="table-filter"`, and `app.js` runs `document.querySelectorAll("[data-component]").forEach(el => createComponent(el.dataset.component, el, deps).mount())`.
- API calls go through one `js/api.js` client (base URL, JSON, errors as `ApiError`), never `fetch` scattered in components.
- Filters, sorting and page number live in the URL, so that reload, back and sharing a link keep the view.
- Bootstrap JS: create instances with `bootstrap.Modal.getOrCreateInstance(el)`. Never mix data attributes and JS control of the same widget.
- With jQuery: the same component classes, `$(el)` inside the class, event delegation (`$(root).on("click", "[data-action]", ...)`), no inline `onclick`.
- Escape all user text inserted as HTML (`textContent`, or a small `escapeHtml`). Never use `innerHTML` with unescaped data.

## 6. Accessibility (WCAG 2.2 AA as the floor)

- **Structure**: `lang` set; one `h1`; headings in order; tables have `<th scope>`; more than one `nav` means each has an `aria-label`.
- **Native first**: buttons are `<button>`, links are `<a href>`. Use ARIA only where HTML has no element for it. For tabs, menus and comboboxes follow the [WAI-ARIA patterns](https://www.w3.org/WAI/ARIA/apg/patterns/), arrow keys included.
- **Names**: a label for every input, `alt` on images (`alt=""` when decorative), `aria-label` on an icon-only button, `aria-labelledby` on modals.
- **Keyboard**: everything works with Tab, Enter, Space and Escape; focus is always visible; no traps. A modal keeps focus inside and returns it to the button that opened it.
- **Forms**: link the error to its field with `aria-describedby` and `aria-invalid`, mark required fields with more than colour, and set `autocomplete` on known fields.
- **Changes**: announce them with `role="status"`, or `role="alert"` for errors.
- **Contrast**: 4.5:1 for text; 3:1 for large text (24px, or about 18.7px bold), control borders and focus rings. Colour is never the only signal.
- **Size and motion**: touch targets of at least 44px (24px is the WCAG AA minimum), usable at 200% zoom, and animation off under `prefers-reduced-motion: reduce`.

## 7. Before saying done

- [ ] The page was opened locally with screenshots at 375, 768 and 1280 px (Playwright or the browser tools you have), and each was looked at: no horizontal scroll, no overlapping or cut-off text, states visible. A 320 px pass shows no horizontal scroll either.
- [ ] The browser console shows no errors and no failed requests. An SRI mismatch shows up here.
- [ ] The page was walked with the keyboard only, once from top to bottom.
- [ ] Lighthouse or axe, if available: accessibility at least 90, with the score reported; otherwise say that it was not run. A good score does not replace the keyboard walk.
- [ ] The reply names the stack and why (section 0), the files, the screenshots checked, and what was not verified.

For a full acceptance test use `browser-qa`.
