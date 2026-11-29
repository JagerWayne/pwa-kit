# pwa-kit

Claude Code marketplace with one plugin, **pwa-kit**: turn static HTML apps and games (GitHub Pages) into installable, offline, self-updating PWAs, with Share Game (link + QR code), update progress bar, title menu and more. It can also split a monolithic `index.html` into a clean HTML/CSS/ES-module project first.

```
/plugin marketplace add jagerwayne/pwa-kit
/plugin install pwa-kit@jagerwayne-tools
```

Then run `/pwa-kit:split` to break a single-file app into modules (optional), `/pwa-kit:pwa` in your game repo (`/pwa-kit:pwa-check` to audit, `/pwa-kit:pwa-release` to release). Details: [plugins/pwa-kit/README.md](plugins/pwa-kit/README.md).

## Use it in the online Claude (claude.ai / Cowork)

The online Claude uses **Skills** rather than slash commands. Download the zips from [`dist/`](dist/):

- [`pwa-kit-split.zip`](dist/pwa-kit-split.zip) splits a monolithic `index.html` into an HTML/CSS/ES-module project.
- [`pwa-kit-pwa.zip`](dist/pwa-kit-pwa.zip) makes a static app an installable, offline, self-updating PWA, or audits one.

1. In claude.ai, open the **Skills** settings (under **Settings -> Capabilities**, or **Customize** in newer layouts). Make sure code execution / file creation is on, then choose **Upload skill** and pick a zip. Repeat for the second one.
2. In a chat, upload your `index.html` (or a zip of the whole project) and ask, e.g. *"split this into modules"* or *"make this an installable offline PWA"*. Claude loads the matching skill and hands back a zip of the finished project.

Notes: browser-based checks need Playwright, which the claude.ai sandbox may not have. Claude then reports those checks as "not tested". For an organization, an owner can add the skills for everyone instead.

Working on this repo with an AI agent? Start with [CLAUDE.md](CLAUDE.md).
