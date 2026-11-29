---
name: pwa-kit-split
description: Split a monolithic single-file index.html (inline CSS and JavaScript) into a clean GitHub Pages-ready project - HTML shell, css/ files and ES modules (main, state, dom, events, utils) - without changing behaviour. Use when the user uploads or points to one big HTML file and asks to split, modularise, refactor, clean up or "deconstruct" it, or before making it a PWA.
---

# pwa-kit: split a monolithic HTML file

Turn one big `index.html` into a multi-file static app with **zero behaviour change**. Vanilla HTML/CSS/ES modules, no build step, hosted on GitHub Pages (case-sensitive, served from `/<repo>/`, so every path is relative).

## Files in this skill
Find this skill's folder first (the folder holding this SKILL.md; in Claude Code it may be `${CLAUDE_PLUGIN_ROOT}/skills/pwa-kit-split`; otherwise search for `split-monolith.mjs`). Templates are in `templates/split/` there, or in `${CLAUDE_PLUGIN_ROOT}/templates/split/` inside the plugin:
- `split-monolith.mjs` - mechanical pass: inline `<style>`/`<script>` to files, relative paths fixed, `SPLIT-REPORT.md` inventory.
- `verify-split.mjs` - before/after comparison in headless Chromium (needs Playwright), with `--actions` click/key replay.
- `check-placeholders.mjs` - fails if any `__PLACEHOLDER__` is left.
- `skeleton/` - placeholder files (`index.html`, `css/base|layout|components.css`, `js/main|state|dom|events|utils.js`, `ARCHITECTURE.md`) whose `@file` headers say what each file owns.
- `reference/split.md` - the full procedure. **Read it before starting.**

## Pick the workflow for where you are running
- **Claude Code (repo checked out):** follow `reference/split.md` exactly, in the repo, commit after the mechanical pass.
- **claude.ai / Cowork (uploaded file, sandbox):** copy the uploaded HTML (plus any images/fonts it uses) into a working folder, run the same steps there with `node`, and hand back a **zip of the finished project** (and a short summary) in the outputs folder. If the user gave no file, ask them to upload `index.html` (and its asset folders, so paths can be checked).
- **No `node`:** do the mechanical pass by hand following the same rules (keep order, classic scripts stay classic, add `../` to relative `url()`/`@import`/module imports), then the module split.
- **No Playwright:** run `split-monolith.mjs` and `check-placeholders.mjs` anyway; review the diff carefully and report the browser comparison as **not tested**. Never claim a check you could not run.

## Non-negotiables
1. Move code, don't rewrite it: same identifiers, logic and comments; no new features, no framework, no reformatting.
2. Two passes: mechanical extraction (verified) first, then the module split (verified after each module).
3. Every inline `on*=` handler becomes an `addEventListener` in `js/events.js`; shared mutable values live on an exported `state` object.
4. Relative paths only, lowercase file names, `.nojekyll` at the root. Storage keys prefixed, never `localStorage.clear()`.
5. Finish with: file tree with line counts, what went where, behaviour-relevant changes, each check as pass / fail / not tested, and the next step (the `pwa-kit-pwa` skill to make it an installable offline PWA).
