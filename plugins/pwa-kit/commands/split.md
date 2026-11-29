---
description: Decompose a monolithic index.html into a GitHub Pages-ready multi-file app (HTML shell, CSS, ES modules) with zero behaviour change, verified in a headless browser
argument-hint: "[path/to/index.html] [--mechanical-only] [--classic] [--out dir]"
---

Refactor a single monolithic HTML file into a clean multi-file static app, acting as a senior frontend architect. Arguments: $ARGUMENTS (default input `./index.html`).

**Goal:** preserve 100% of functionality, styling and runtime behaviour. Vanilla HTML5, CSS3, ES2022+ (`<script type="module">`). No build step, bundler or server code. Hosting is GitHub Pages: HTTPS, Linux (case-sensitive file names), served from a sub-path `https://<user>.github.io/<repo>/`, so every path is relative.

**Templates:** `${CLAUDE_PLUGIN_ROOT}/templates/split` (if not expanded, Glob `**/pwa-kit/templates/split/split-monolith.mjs`):
- `split-monolith.mjs` - mechanical pass + `SPLIT-REPORT.md` inventory.
- `verify-split.mjs` - compares the monolith and the split in headless Chromium (deterministic clock, pixel diff with `diff-N.png`, optional `--actions` replay).
- `check-placeholders.mjs` - fails if any `__PLACEHOLDER__` is left.
- `skeleton/` - placeholder files with `@file` headers stating what each file owns and must not do. Copy them, fill the `__PLACEHOLDER__`s, keep the headers.

Flags: `--mechanical-only` = stop after step 2. `--classic` = keep classic scripts (no module conversion; for code that leans on globals everywhere, or when the user wants the smallest change). `--out dir` = write the split somewhere else and leave the original untouched.

## Target structure
```text
./
├── index.html          # semantic shell + asset links (<= ~100 lines)
├── .nojekyll
├── ARCHITECTURE.md     # file map for humans and AI agents (from skeleton/)
├── css/
│   ├── base.css        # tokens, resets, typography      (one styles.css is fine if the CSS is <= 130 lines)
│   ├── layout.css      # page regions, breakpoints
│   └── components.css  # buttons, dialogs, HUD
└── js/
    ├── main.js         # entry point: startup order only
    ├── state.js        # state, constants, persistence
    ├── dom.js          # element refs, rendering helpers
    ├── events.js       # listeners, interaction handlers
    ├── utils.js        # pure helpers
    └── <domain>.js     # game.js, audio.js, render-canvas.js ... when a concern is big enough (> ~150 lines)
```
Dependency direction: `main -> events -> state, dom, utils`; `dom -> utils`; `state -> utils`. No cycles; nothing imports `main.js` or `events.js`.

## 0. Safety first
1. `git status` must be clean (or commit/stash with the user's OK) so the split is one reviewable diff. Work on the current branch.
2. Note what the app does: run it with Playwright, take a screenshot, list console errors that **already** exist (they are not yours to fix, and must not get worse). Read the whole file before planning.
3. If the file is small (< ~150 lines) or already multi-file, say so and ask whether a split is still wanted.

## 1. Plan (print it, then continue without asking unless blocked)
Name the domains you see (e.g. "board state", "rendering", "input", "audio", "save/load", "menus") and which module each goes to. Flag risks: inline `on*=` handlers, globals shared between scripts, `document.write`, `this` at top level, code that runs before later markup exists, `eval`/`new Function` that reads globals, external CDN libraries, root-relative URLs.

## 2. Mechanical pass (no behaviour change, verified)
1. `node <split>/split-monolith.mjs index.html` (add `--out <dir>` if requested). It moves inline `<style>` to `css/` and inline `<script>` to `js/` in the original order, keeps classic scripts classic, rewrites relative `url()`/`@import` and module `import` paths with `../` for the new folder (listed under "Path rewrites"), writes `index.monolith.html` as the reference and `SPLIT-REPORT.md` (inline handlers, top-level names, globals, storage keys, DOM ids, external and root-relative URLs).
2. Write `actions.json` (a JSON array of steps: `"click #start"`, `"press ArrowUp"`, `"fill #name Bob"`, `"wait 500"`, `"reload"`) that drives the app's main interactions: one step per inline handler in SPLIT-REPORT.md, the main keys, a save then `reload`. Keep it out of the deployed files (or delete it at the end).
3. Verify: `node <split>/verify-split.mjs index.monolith.html . --sub <repo> --actions actions.json`. On a screenshot FAIL, look at `verify-split-out/diff-N.png` (changed pixels in red). Must pass before going on. Commit this step ("split: extract inline CSS/JS") so step 3 has a working fallback.
4. With `--mechanical-only`, stop here and report.

## 3. Semantic pass (into modules)
Copy `skeleton/` files that don't exist yet. Then move code, in this order, re-running the verifier (with `--actions`) after each module:
1. **CSS:** split `css/styles.css` into base/layout/components when > 130 lines. **Keep source order**: the cascade must resolve identically (link the files in that order; a rule may only move to an earlier file if nothing later depends on overriding it). Keep `@import`/`@font-face` at the top of the first file; relative URLs are already `../`-prefixed by the mechanical pass, keep them that way when moving rules between files in `css/` (one level deeper, e.g. `css/components/`, needs `../../`). Static inline `style=""` attributes listed in the report may become classes.
2. **utils.js:** pure functions (no DOM, no shared state).
3. **state.js:** constants, the state object, every storage read/write (prefixed keys listed once in `SAVE_KEYS`; never `localStorage.clear()`, other apps share the `github.io` origin). All storage calls in `try/catch`.
4. **dom.js:** every `getElementById`/`querySelector` done once into `els`; render/update functions.
5. **events.js:** every `addEventListener`, plus each inline `on*=` attribute from `SPLIT-REPORT.md` turned into a listener (then remove the attribute). Use delegation for repeated or dynamically created elements.
6. **domain modules** for big concerns (game loop, physics, audio, canvas drawing, networking).
7. **main.js:** imports and startup in the original order of effects.

Rules while moving:
- Keep identifiers, logic and comments as they are; this is a move, not a rewrite. No new features, no "improvements", no framework, no reformatting of untouched code. Fix nothing silently: list bugs you notice for the report.
- Shared mutable values become properties of an exported object (`state.score`), because an imported `let` binding is read-only in other modules.
- **Module semantics differ from classic scripts:** strict mode (assignments to undeclared names throw, `this` is `undefined` at top level), own scope (no implicit globals), deferred execution (DOM is parsed; `DOMContentLoaded` may already be past only if you `await` - normally it still fires after modules), and `file://` does not load modules (test over HTTP; GitHub Pages is fine).
- If a third-party script or remaining inline code needs a global, expose exactly that name with `window.name = name` in the module that owns it and comment why. Prefer removing the need.
- Every import path is relative with the extension: `import { x } from './utils.js'`. Lowercase file names (Pages is case-sensitive; macOS/Windows hide the mistake).
- Hosted library loaded from a CDN: keep it working as-is here, and recommend `/pwa-kit:pwa` (which vendors and pins libraries) in the report.
- With `--classic`: same files and responsibilities, but plain `<script src>` tags in dependency order, and a single namespace object (`window.App = window.App || {}`) instead of imports.

## 4. Finish
1. `index.html` is a shell: no inline `<style>`, `<script>` with code, or `on*=` attributes (importmaps/JSON-LD may stay inline). ≲ 100 lines where the markup allows; if the markup itself is long, say so rather than hiding it in JS strings.
2. Run `node <split>/check-placeholders.mjs .`: it must print "No placeholders left". Fill in `ARCHITECTURE.md` (file map, data flow, storage keys). Keep `SPLIT-REPORT.md` only if the user wants it; delete `index.monolith.html` once the final verification passes and the user agrees (git history keeps it).
3. If the project is a pwa-kit PWA (`sw.js`, `js/boot/files.js` exist): add every new file to `APP_FILES`, remove deleted ones, run `node tools/make-sizes.mjs`, bump `APP_VERSION` (new file set = new release), run `/pwa-kit:pwa-check`.
4. Final verification: `verify-split.mjs --actions actions.json` (all PASS; the "globals" row is informational). Animations and canvas games are compared on a paused fake clock; if something time-based still differs, explain it rather than raising `--px`. Check at a phone size too (390x844 or 844x390 for landscape games).

Report: the file tree with line counts, which domain went where, every behaviour-relevant change (removed globals, inline handlers converted, timing differences), each check as pass / fail / not testable, bugs noticed but not fixed, and next steps (`/pwa-kit:pwa` to make it an installable offline PWA).
