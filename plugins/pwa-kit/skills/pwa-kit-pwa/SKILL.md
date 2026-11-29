---
name: pwa-kit-pwa
description: Turn a static HTML app or game (GitHub Pages) into an installable, offline, self-updating Progressive Web App - manifest, icons, service worker with byte-based update progress bar, Check for updates, version display, title menu, Share Game (link + QR), delete save, landscape lock - or audit an existing PWA setup. Use when the user asks to make an app installable, work offline, add a service worker or manifest, add an update button, or check/fix their PWA.
---

# pwa-kit: make a static app a PWA

## Files in this skill
Find this skill's folder (the one holding this SKILL.md; in Claude Code templates may instead be at `${CLAUDE_PLUGIN_ROOT}/templates/`; otherwise search for `verify-pwa.mjs`). In `templates/`: `sw.js`, `pwa-client.js`, `pwa-ui.html`, `share.js`, `manifest.webmanifest`, `version.js`, `files.js`, `make-sizes.mjs`, `check-deps.mjs`, `verify-pwa.mjs`. Copy and adapt them; replace every `__PLACEHOLDER__`; never invent a different update mechanism.

In `reference/`:
- `pwa.md` - full conversion procedure. **Read it before changing anything.**
- `pwa-check.md` - audit only (change nothing).
- `pwa-release.md` - cutting a release (version bump, file sizes, verify).
Pick the one matching the request. Options the user may mention: landscape/portrait/any, no title menu, no Share Game, silent updates, audit only.

## Pick the workflow for where you are running
- **Claude Code (repo checked out):** follow the reference procedure in the repo.
- **claude.ai / Cowork (uploaded files, sandbox):** ask for the whole project (a zip of the repo, or all files) if you only have part of it, because the service worker must list every file. Work in a copy, then return a **zip of the finished project** plus a summary and the release steps.
- **Big single-file app:** suggest the `pwa-kit-split` skill first.
- **No network:** libraries cannot be looked up or vendored; keep existing ones, list what to upgrade, say so.
- **No Playwright:** skip `verify-pwa.mjs` and browser tests and report them as **not tested**; still do the static checks by reading the files. Never claim a check you could not run.

## Always
GitHub Pages sub-folder hosting: relative paths, lowercase names, `.nojekyll`. Unique cache/storage prefix per app. One version number in `js/boot/version.js`. Finish by telling the user to test on a real phone (Android Chrome install + update, iPhone Add to Home Screen).
