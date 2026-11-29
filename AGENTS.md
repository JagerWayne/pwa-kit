# AGENTS.md - guide for AI agents working on this repo (same content as CLAUDE.md)

This repo is a **Claude Code plugin marketplace** (`jagerwayne-tools`) with one plugin, `pwa-kit`. There is no app to build or run here: the product is Markdown command prompts plus template files that the commands copy into a user's project.

## Layout
| Path | What it is |
|---|---|
| `.claude-plugin/marketplace.json` | marketplace manifest (lists plugins) |
| `plugins/pwa-kit/.claude-plugin/plugin.json` | plugin manifest - bump `version` on every release |
| `plugins/pwa-kit/commands/*.md` | slash commands: `pwa`, `pwa-check`, `pwa-release`, `split` (frontmatter `description` + `argument-hint`, body is the prompt) |
| `plugins/pwa-kit/skills/*/SKILL.md` | skills `pwa-kit-split`, `pwa-kit-pwa` (Claude Code + claude.ai); they point to `reference/` and `templates/`, which only exist in the built zip, or to `${CLAUDE_PLUGIN_ROOT}` in the plugin |
| `tools/build-skills.mjs`, `dist/*.zip` | builds the self-contained skill zips for claude.ai upload (commit the rebuilt zips) |
| `plugins/pwa-kit/templates/` | PWA templates (`sw.js`, `pwa-client.js`, ...) - see `templates/README.md` |
| `plugins/pwa-kit/templates/split/` | monolith splitter: `split-monolith.mjs`, `verify-split.mjs`, `check-placeholders.mjs`, `skeleton/` placeholder files |
| `tests/` | `run.mjs` + `fixtures/` (each fixture is a monolith; an optional `actions.json` is replayed) |
| `.github/workflows/test.yml` | CI: syntax check, manifest/changelog versions, `tests/run.mjs` |

## Conventions
- Templates use `__UPPER_SNAKE__` placeholders; every one is listed in `templates/README.md`. Add new ones there.
- Skeleton files start with an `@file` header: what the file owns and what it must not do. Keep that format.
- Scripts are Node 18+ ESM with **no dependencies** (Playwright only for verifiers, resolved from cwd, next to the script, or global npm).
- A command and its skill share one procedure: edit `commands/*.md`; the zip copies it into `reference/`.
- Commands reference templates via `${CLAUDE_PLUGIN_ROOT}/templates` with a Glob fallback.
- Generated apps target GitHub Pages: relative paths, lowercase names, `.nojekyll`.

## Testing changes
- `node tests/run.mjs` (needs Playwright). Add a fixture under `tests/fixtures/<name>/index.html` for each splitter bug you fix.
- `node --check <file>` for every changed `.mjs`/`.js`.
- PWA: `node templates/verify-pwa.mjs <app-dir> --sub x` on a sample app.
- `CLAUDE.md` and `AGENTS.md` (for non-Claude agents) must stay identical below the first line; the tests check it.

## Releasing
1. Bump `version` in `plugins/pwa-kit/.claude-plugin/plugin.json`.
2. Add a `**x.y.z:**` changelog entry in `plugins/pwa-kit/README.md` (CI checks it exists).
3. `node tools/build-skills.mjs` and commit `dist/*.zip` if a command, skill or template changed.
4. `node tests/run.mjs`, open a PR, merge.
5. Tag the merge commit `vx.y.z` and create a GitHub release with the changelog entry.
