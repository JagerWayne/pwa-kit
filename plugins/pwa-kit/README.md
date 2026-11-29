# pwa-kit

A Claude Code plugin that turns a static HTML app or game (hosted on GitHub Pages) into an installable, offline, self-updating Progressive Web App.

## Commands

| Command | What it does |
| --- | --- |
| `/pwa-kit:pwa [name] [--landscape\|--portrait\|--any] [--audit] [--no-title] [--no-share] [--silent-updates]` | Full conversion: manifest, proper icon, service worker, byte-based update progress bar, Check for updates, version display, title menu (New / Continue / Options / Share Game / Exit), Share Game dialog (link, copy, native share sheet, QR code), Delete save, forced landscape, install button, latest vendored libraries, docs, verification. Audits and fixes existing PWA pieces instead of duplicating them. |
| `/pwa-kit:split [index.html] [--mechanical-only] [--classic] [--out dir]` | Decompose a monolithic `index.html` into a GitHub Pages-ready app: HTML shell, `css/` (base/layout/components) and ES modules (`main`, `state`, `dom`, `events`, `utils` + domain modules). Two passes: a mechanical extraction that cannot change behaviour, then a module split, each checked by a headless-browser diff against the original. Run it before `/pwa-kit:pwa` on single-file apps. |
| `/pwa-kit:pwa-check` | Read-only audit plus the headless-browser verifier. |
| `/pwa-kit:pwa-release` | Release flow: file list, library check, version bump, file sizes, verify, commit. |

## Skills (also for claude.ai)

`skills/pwa-kit-split` and `skills/pwa-kit-pwa` load automatically in Claude Code when a request matches. They are built into self-contained zips for claude.ai / Cowork with `node tools/build-skills.mjs` (output in `dist/`). Upload steps are in the [top-level README](../../README.md#use-it-in-the-online-claude-claudeai--cowork).

## Install

```
/plugin marketplace add jagerwayne/pwa-kit
/plugin install pwa-kit@jagerwayne-tools
```

(or `claude --plugin-dir ./plugins/pwa-kit` to try it locally).

## Typical flow

1. `/pwa-kit:split` - break the monolith into files (optional, for single-file apps).
2. `/pwa-kit:pwa` - make it an installable offline PWA.
3. `/pwa-kit:pwa-release` - every later release.

## templates/

Full index with every placeholder: [templates/README.md](templates/README.md). `split/` holds `split-monolith.mjs` (inline CSS/JS to files + `SPLIT-REPORT.md` inventory), `verify-split.mjs` (before/after diff after load and after each `--actions` step: errors, 404s, title, text, computed styles, storage keys, screenshot with `diff-N.png`), `check-placeholders.mjs` and `skeleton/` (placeholder files with `@file` ownership headers and `ARCHITECTURE.md`, so AI agents know where each piece of code belongs).

PWA code the commands copy and adapt: `sw.js`, `pwa-client.js`, `pwa-ui.html`, `share.js`, `manifest.webmanifest`, `version.js`, `files.js`, `make-sizes.mjs`, `check-deps.mjs`, and `verify-pwa.mjs` (static checks, sub-folder serving, service worker, cache contents, offline reload and the Share Game dialog in headless Chromium; needs Playwright).

## Changelog

- **1.3.0:** skills `pwa-kit-split` and `pwa-kit-pwa` for the online Claude (claude.ai / Cowork) and Claude Code, built into self-contained zips in `dist/` by `tools/build-skills.mjs`.
- **1.2.1:** splitter rewrites relative CSS `url()`/`@import` and module `import` paths for the new `css/`/`js/` folders (they 404'd before) and reports inline `style=""`; `verify-split.mjs` runs on a paused fake clock, catches small visual changes (absolute pixel threshold) and writes `diff-N.png`, and replays an `--actions` file on both versions; new `check-placeholders.mjs`; tests and CI.
- **1.2.0:** `/pwa-kit:split` monolith decomposition with `split-monolith.mjs`, `verify-split.mjs` and a placeholder skeleton; `/pwa-kit:pwa` offers the split for single-file apps; `CLAUDE.md`/`AGENTS.md` and a templates index for AI agents.
- **1.1.0:** Share Game (link, copy, native share sheet, QR code) with `share.js`, vendored `qrcode-generator`, verifier checks; service-worker template no longer lets a late throttled progress update overwrite the final one.
- **1.0.0:** first release.
