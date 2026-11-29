# templates/

Files the commands copy into a project and adapt. Replace every `__PLACEHOLDER__`; never leave one behind
(`grep -rn '__[A-Z_]*__' .` must print nothing in the finished project).

## PWA (`/pwa-kit:pwa`)
| File | Goes to | Placeholders |
|---|---|---|
| `sw.js` | `./sw.js` | `__PREFIX__` |
| `pwa-client.js` | pasted into the startup script | see file |
| `pwa-ui.html` | markup + CSS merged into the page | see file |
| `share.js` | `js/share.js` | - (configured by `window.PWA_SHARE`) |
| `manifest.webmanifest` | `./manifest.webmanifest` | name, colours, orientation |
| `version.js` | `js/boot/version.js` | - |
| `files.js` | `js/boot/files.js` | file list |
| `make-sizes.mjs`, `check-deps.mjs` | `tools/` | - |
| `verify-pwa.mjs` | run from here | - |

## Monolith split (`/pwa-kit:split`) - `split/`
| File | Use |
|---|---|
| `split-monolith.mjs` | `node split-monolith.mjs index.html [--out dir] [--force]`: inline CSS/JS -> files, writes `SPLIT-REPORT.md` |
| `verify-split.mjs` | `node verify-split.mjs before.html after-dir [--sub app] [--size WxH] [--wait ms] [--actions steps.json] [--px 40] [--out dir]`: behaviour diff |
| `check-placeholders.mjs` | `node check-placeholders.mjs [dir]`: exit 1 if any `__PLACEHOLDER__` is left |
| `skeleton/` | placeholder project: `index.html`, `css/{base,layout,components}.css`, `js/{main,state,dom,events,utils}.js`, `ARCHITECTURE.md`, `.nojekyll` |

Skeleton placeholders: `__APP_NAME__`, `__LANG__`, `__DESCRIPTION__`, `__MARKUP__`, `__TOKENS__`, `__PREFIX__`,
`__CONSTANTS__`, `__DEFAULTS__`, `__MIGRATE__`, `__ELEMENTS__`, `__RENDER__`, `__HANDLERS__`, `__UTILS__`, `__START__`,
`__ONE_LINE_DESCRIPTION__`, `__PAGES_URL__`, `__KEYS__`.
