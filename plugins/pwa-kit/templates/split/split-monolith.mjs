// Mechanical first pass of a monolith split.   node split-monolith.mjs <index.html> [--out <dir>] [--force]
//
// Moves every inline <style> into css/ and every inline <script> into js/ WITHOUT changing behaviour:
//   - classic scripts stay classic (<script src defer-free, same order>), so globals and inline onclick= keep working;
//   - type="module" scripts stay modules; importmaps, JSON and other non-JS script types stay inline.
//   - <style media="..."> keeps its media query via <link media>.
// It writes the new index.html plus SPLIT-REPORT.md: an inventory (globals, inline handlers, storage keys,
// external URLs, function list) that the AI uses for the semantic split into state/dom/events/utils modules.
// The original file is kept as index.monolith.html (unless the output dir differs). Node 18+, no dependencies.
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { dirname, join, resolve, relative } from 'node:path';

const args = process.argv.slice(2);
const input = resolve(args.find((a) => !a.startsWith('--')) || 'index.html');
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const out = resolve(opt('out', dirname(input)));
const force = args.includes('--force');
if (!existsSync(input)) { console.error('Not found: ' + input); process.exit(1); }

const src = readFileSync(input, 'utf8');
const lines = (s) => s.split('\n').length;
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return m ? (m[2] ?? m[3] ?? m[4]) : null; };
const hasAttr = (tag, name) => new RegExp(`\\s${name}(\\s|=|>|$)`, 'i').test(tag);
const dedent = (s) => {
  const body = s.replace(/^\s*\n/, '').replace(/\s+$/, '');
  const ind = Math.min(...body.split('\n').filter((l) => l.trim()).map((l) => l.match(/^[ \t]*/)[0].length));
  return body.split('\n').map((l) => l.slice(Number.isFinite(ind) ? ind : 0)).join('\n') + '\n';
};

const files = [];          // { path, content, kind }
const report = { styles: [], scripts: [], keptInline: [], rewrites: [] };

// Extracted files live one folder deeper (css/, js/), so relative URLs that resolved from the page must gain '../'.
const isRel = (u) => u && !/^([a-z][a-z0-9+.-]*:|\/|#|\$\{)/i.test(u.trim());
const up = (u, file) => { const n = '../' + u.replace(/^\.\//, ''); report.rewrites.push(`${file}: ${u} -> ${n}`); return n; };
const fixCss = (code, file) => code
  .replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (m, q, u) => isRel(u) ? `url(${q}${up(u, file)}${q})` : m)
  .replace(/@import\s+(['"])([^'"]+)\1/gi, (m, q, u) => isRel(u) ? `@import ${q}${up(u, file)}${q}` : m);
const fixModule = (code, file) => code   // only ./ and ../ specifiers: bare names go through the importmap
  .replace(/(\bimport\s*\(\s*|\bfrom\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"]+)\2/g, (m, k, q, u) => `${k}${q}${up(u, file)}${q}`);
let css = 0, js = 0, mod = 0;

// Blocks inside HTML comments must not be touched: mask comments first.
const masks = [];
let html = src.replace(/<!--[\s\S]*?-->/g, (m) => { masks.push(m); return `\u0000C${masks.length - 1}\u0000`; });

html = html.replace(/<style\b([^>]*)>([\s\S]*?)<\/style\s*>/gi, (all, attrs, body) => {
  if (!body.trim()) return all;
  const name = css === 0 ? 'css/styles.css' : `css/styles-${css + 1}.css`; css++;
  files.push({ path: name, content: fixCss(dedent(body), name), kind: 'css' });
  report.styles.push({ name, lines: lines(dedent(body)) - 1 });
  const media = attr('<x' + attrs, 'media');
  return `<link rel="stylesheet" href="${name}"${media ? ` media="${media}"` : ''}>`;
});

html = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, (all, attrs, body) => {
  const tag = '<script' + attrs;
  if (attr(tag, 'src') || !body.trim()) return all;                  // already external / empty
  const type = (attr(tag, 'type') || '').toLowerCase();
  const isModule = type === 'module';
  const isClassic = !type || /^(text|application)\/(javascript|ecmascript)$/.test(type);
  if (!isModule && !isClassic) { report.keptInline.push(type); return all; } // importmap, JSON-LD, shaders, templates
  const name = isModule ? `js/module-${++mod}.js` : `js/script-${++js}.js`;
  files.push({ path: name, content: isModule ? fixModule(dedent(body), name) : dedent(body), kind: 'js' });
  report.scripts.push({ name, lines: lines(dedent(body)) - 1, module: isModule, async: hasAttr(tag, 'async'), defer: hasAttr(tag, 'defer') });
  const keep = attrs.replace(/\s(type|async|defer)(\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/gi, '');
  return `<script${keep}${isModule ? ' type="module"' : ''} src="${name}"></script>`;
});
html = html.replace(/\u0000C(\d+)\u0000/g, (_, i) => masks[+i]);

// ---- inventory for the semantic split ----------------------------------------------------------------------
const allJs = files.filter((f) => f.kind === 'js').map((f) => f.content).join('\n');
const uniq = (a) => [...new Set(a)].sort();
const handlers = uniq([...html.matchAll(/\s(on[a-z]+)\s*=\s*["']([^"']*)["']/gi)].map((m) => `${m[1]}="${m[2].trim().slice(0, 60)}"`));
const handlerCalls = uniq([...html.matchAll(/\son[a-z]+\s*=\s*["']\s*([A-Za-z_$][\w$]*)\s*\(/gi)].map((m) => m[1]));
const topLevel = uniq([...allJs.matchAll(/^(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)|^(?:var|let|const|class)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1] || m[2]));
const windowProps = uniq([...allJs.matchAll(/window\.([A-Za-z_$][\w$]*)\s*=/g)].map((m) => m[1]));
const storage = uniq([...allJs.matchAll(/(localStorage|sessionStorage)\.(?:getItem|setItem|removeItem)\(\s*(['"`])([^'"`]+)\2/g)].map((m) => `${m[1]}: ${m[3]}`));
const idb = /indexedDB\.open/.test(allJs), cookies = /document\.cookie/.test(allJs);
const ids = uniq([...html.matchAll(/\sid\s*=\s*["']([^"']+)["']/g)].map((m) => m[1]));
const getById = uniq([...allJs.matchAll(/getElementById\(\s*['"`]([^'"`]+)/g)].map((m) => m[1]));
const external = uniq([...src.matchAll(/(?:src|href)\s*=\s*["'](https?:\/\/[^"']+)/g), ...allJs.matchAll(/from\s+['"](https?:\/\/[^'"]+)/g)].map((m) => m[1]));
const rootRel = uniq([...src.matchAll(/(?:src|href)\s*=\s*["'](\/(?!\/)[^"']*)/g)].map((m) => m[1]));
const styleAttrs = [...html.matchAll(/\sstyle\s*=\s*["']([^"']*)["']/gi)].map((m) => m[1].trim()).filter(Boolean);
const listeners = (allJs.match(/addEventListener\(/g) || []).length;
const timers = (allJs.match(/\b(setInterval|requestAnimationFrame)\(/g) || []).length;

// ---- write ------------------------------------------------------------------------------------------------
const same = out === dirname(input);
const target = join(out, 'index.html');
if (same) {
  const backup = join(out, 'index.monolith.html');
  if (existsSync(backup) && !force) { console.error('index.monolith.html exists (already split?). Use --force to overwrite.'); process.exit(1); }
  copyFileSync(input, backup);
}
for (const f of files) {
  const p = join(out, f.path);
  if (existsSync(p) && !force) { console.error(`${f.path} exists. Use --force to overwrite.`); process.exit(1); }
}
for (const f of files) { mkdirSync(dirname(join(out, f.path)), { recursive: true }); writeFileSync(join(out, f.path), f.content); }
mkdirSync(out, { recursive: true });
writeFileSync(target, html);
if (!existsSync(join(out, '.nojekyll'))) writeFileSync(join(out, '.nojekyll'), '');

const li = (a, empty = '_none_') => a.length ? a.map((x) => `- \`${x}\``).join('\n') : empty;
const md = `# Split report

Source: \`${relative(out, input) || 'index.html'}\` (${lines(src)} lines) -> \`index.html\` (${lines(html)} lines)${same ? ', original kept as `index.monolith.html`' : ''}.

This is the **mechanical pass**: code was moved, not changed, so behaviour is identical. Next comes the
**semantic pass** (\`/pwa-kit:split\` step 3): split the extracted files into the target modules below.

## Extracted files
| File | Lines | Notes |
|---|---|---|
${[...report.styles.map((s) => `| \`${s.name}\` | ${s.lines} | ${s.lines > 130 ? 'split by domain (base / layout / components)' : ''} |`),
  ...report.scripts.map((s) => `| \`${s.name}\` | ${s.lines} | ${s.module ? 'module' : 'classic (shared global scope)'}${s.async ? ', async' : ''}${s.defer ? ', defer' : ''} |`)].join('\n')}
${report.keptInline.length ? `\nKept inline (not JavaScript): ${uniq(report.keptInline).map((t) => '`' + t + '`').join(', ')}\n` : ''}
## Things that break when classic scripts become modules (handle each one)
Modules have their own scope and run deferred. Every name below that HTML or another script reaches as a global
must be exported/imported, attached with \`addEventListener\` in \`events.js\`, or (last resort) assigned to \`window\`.

**Inline event handlers in HTML** (${handlers.length}) - move to \`events.js\`, remove the attribute:
${li(handlers)}

**Functions called from inline handlers:** ${handlerCalls.length ? handlerCalls.map((x) => '`' + x + '`').join(', ') : '_none_'}

**Top-level declarations** (${topLevel.length}) - assign each to one module:
${li(topLevel)}

**Explicit \`window.*\` globals:** ${windowProps.length ? windowProps.map((x) => '`' + x + '`').join(', ') : '_none_'}

**Timing:** ${report.scripts.some((s) => !s.module && !s.defer && !s.async) ? 'some classic scripts ran synchronously during parsing; modules are deferred, so check `document.write`, code that expects to run before later markup exists, and `DOMContentLoaded` listeners (they still fire, but code reading `document.readyState` may differ).' : 'no synchronous classic scripts.'}

## State and persistence (-> \`state.js\`)
${li(storage, '_no localStorage/sessionStorage keys found_')}
${idb ? '- IndexedDB is used\n' : ''}${cookies ? '- document.cookie is used\n' : ''}
## DOM (-> \`dom.js\`)
- ${ids.length} element ids in HTML, ${getById.length} looked up by \`getElementById\`
- ids looked up but missing from HTML: ${getById.filter((i) => !ids.includes(i)).map((x) => '`' + x + '`').join(', ') || '_none_'} (may be created at runtime)
- ${listeners} \`addEventListener\` calls, ${timers} \`setInterval\`/\`requestAnimationFrame\` calls

## Path rewrites (code moved one folder down)
${li(report.rewrites, '_none needed_')}

URLs used from classic JS (\`fetch('x.json')\`, \`img.src = 'a.png'\`, \`new Worker('w.js')\`) resolve against the page, not the
script, so they were left as they are and still work.

## Inline style="" attributes (${styleAttrs.length})
Static ones can become CSS classes in the semantic pass; keep the ones JavaScript writes at runtime.
${li(uniq(styleAttrs).slice(0, 15).map((x) => x.slice(0, 80)))}${uniq(styleAttrs).length > 15 ? '\n- ...' : ''}

## GitHub Pages hazards
**Root-relative URLs** (break under \`user.github.io/repo/\`, make them relative): ${rootRel.length ? rootRel.map((x) => '`' + x + '`').join(', ') : '_none_'}

**External URLs** (vendor them with \`/pwa-kit:pwa\` step 2 if they are libraries):
${li(external)}
`;
writeFileSync(join(out, 'SPLIT-REPORT.md'), md);

console.log(`index.html: ${lines(src)} -> ${lines(html)} lines`);
for (const f of files) console.log(`  + ${f.path} (${lines(f.content) - 1} lines)`);
if (report.rewrites.length) console.log(`  ~ ${report.rewrites.length} relative path(s) rewritten for the new folder`);
console.log(`  + SPLIT-REPORT.md  (${handlers.length} inline handlers, ${topLevel.length} top-level names, ${storage.length} storage keys)`);
if (rootRel.length) console.log(`  ! ${rootRel.length} root-relative URL(s): see SPLIT-REPORT.md`);
