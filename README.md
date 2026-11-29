# pwa-kit

Claude Code marketplace with one plugin, **pwa-kit**: turn static HTML apps and games (GitHub Pages) into installable, offline, self-updating PWAs, with Share Game (link + QR code), update progress bar, title menu and more. It can also split a monolithic `index.html` into a clean HTML/CSS/ES-module project first.

```
/plugin marketplace add jagerwayne/pwa-kit
/plugin install pwa-kit@jagerwayne-tools
```

Then run `/pwa-kit:split` to break a single-file app into modules (optional), `/pwa-kit:pwa` in your game repo (`/pwa-kit:pwa-check` to audit, `/pwa-kit:pwa-release` to release). Details: [plugins/pwa-kit/README.md](plugins/pwa-kit/README.md).

Working on this repo with an AI agent? Start with [CLAUDE.md](CLAUDE.md).
