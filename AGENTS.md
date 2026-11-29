# AGENTS.md - guide for AI agents working on this repo (same content as CLAUDE.md)

This repo is a **Claude Code plugin marketplace** (`jagerwayne-tools`) with one plugin, `pwa-kit`. There is no app to build or run here: the product is Markdown command prompts plus template files that the commands copy into a user's project.

## Layout
| Path | What it is |
|---|---|
| `.claude-plugin/marketplace.json` | marketplace manifest (lists plugins) |
| `plugins/pwa-kit/.claude-plugin/plugin.json` | plugin manifest - bump `version` on every release |
| `plugins/pwa-kit/commands/*.md` | slash commands: `pwa`, `pwa-check`, `pwa-release`, `split` (frontmatter `description` + `argument-hint`, body is the prompt) |
| `plugins/pwa-kit/templates/` | PWA templates (`sw.js`, `pwa-client.js`, ...) - see `templates/README.md` |
| `plugins/pwa-kit/templates/split/` | monolith splitter: `split-monolith.mjs`, `verify-split.mjs`, `skeleton/` placeholder files |

## Conventions
- Templates use `__UPPER_SNAKE__` placeholders; every one is listed in `templates/README.md`. Add new ones there.
- Skeleton files start with an `@file` header: what the file owns and what it must not do. Keep that format.
- Scripts are Node 18+ ESM with **no dependencies** (Playwright only for verifiers, resolved from cwd or global npm).
- Commands reference templates via `${CLAUDE_PLUGIN_ROOT}/templates` with a Glob fallback.
- Generated apps target GitHub Pages: relative paths, lowercase names, `.nojekyll`.

## Testing changes
- `node --check <file>` for every changed `.mjs`/`.js`.
- Splitter: make a small monolith in a scratch dir, run `split-monolith.mjs` then `verify-split.mjs index.monolith.html . --sub x`; all rows must PASS.
- PWA: `node templates/verify-pwa.mjs <app-dir> --sub x` on a sample app.
- Update the changelog in `plugins/pwa-kit/README.md` and `version` in `plugin.json`.
