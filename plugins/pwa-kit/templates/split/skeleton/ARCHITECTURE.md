# Architecture

<!-- Placeholder for AI agents and humans: fill in every __PLACEHOLDER__ after a split and keep it current.
     Agents read this file first; keep it short and factual. -->

**App:** __APP_NAME__ - __ONE_LINE_DESCRIPTION__
**Stack:** static HTML + CSS + ES modules, no build step, hosted on GitHub Pages at `__PAGES_URL__`.

## File map
| File | Responsibility | Imports |
|---|---|---|
| `index.html` | markup shell, links CSS and `js/main.js` | - |
| `css/base.css` | tokens, resets, typography | - |
| `css/layout.css` | page regions, breakpoints | - |
| `css/components.css` | buttons, dialogs, HUD | - |
| `js/main.js` | startup order | state, dom, events |
| `js/state.js` | state, constants, persistence | - |
| `js/dom.js` | element refs, rendering | - |
| `js/events.js` | listeners, input handling | state, dom |
| `js/utils.js` | pure helpers | - |

## Data flow
`events.js` (input) -> mutates `state` (state.js) -> `saveState()` -> `render(state)` (dom.js). No module imports `events.js` or `main.js`.

## Storage keys
__KEYS__ (prefix `__PREFIX__`; never `localStorage.clear()`)

## Conventions
- Relative paths only; lowercase file names; `.nojekyll` at the root.
- New file -> add it here (and to `js/boot/files.js` if the app is a pwa-kit PWA).
