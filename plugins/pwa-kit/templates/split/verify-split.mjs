// Proves a split app behaves like the monolith.
//   node verify-split.mjs <before.html> <after-dir> [--sub app] [--size 1280x720] [--wait 800] [--actions steps.json] [--out dir]
// Serves both from a sub-folder (like GitHub Pages: /<sub>/), loads each in headless Chromium and compares, after load
// and after every action step: page/console errors, 404s, document.title, visible text, element count, computed styles
// (sampled), storage keys, and a pixel diff (fails on more than --px changed pixels, default 40). On a visual
// difference it writes before-N.png, after-N.png and diff-N.png (changed pixels in red) to --out (default ./verify-split-out).
// Time is deterministic: Playwright's fake clock drives Date, timers and requestAnimationFrame identically in both
// runs, Math.random is seeded, CSS animations/transitions are paused.
// --actions: JSON array of steps, each a string: "click <selector>", "press <key>", "fill <selector> <text>",
//   "hover <selector>", "wait <ms>" (advances the fake clock), "reload". Both versions run the same steps.
// Needs Playwright (preinstalled in Claude Code cloud sessions). Exit code 1 on any difference.
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, extname, resolve, dirname, basename } from 'node:path';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const args = process.argv.slice(2);
const pos = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] || '').startsWith('--'));
if (pos.length < 2) { console.error('usage: node verify-split.mjs <before.html> <after-dir> [--sub app]'); process.exit(2); }
const before = resolve(pos[0]), after = resolve(pos[1]);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const sub = opt('sub', 'app'), wait = +opt('wait', 800), maxPx = +opt('px', 40), outDir = resolve(opt('out', 'verify-split-out'));
const actions = opt('actions') ? JSON.parse(readFileSync(resolve(opt('actions')), 'utf8')) : [];
const [W, H] = opt('size', '1280x720').split('x').map(Number);

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff2': 'font/woff2' };
function serve(dir, indexFile) {
  return createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (!p.startsWith(`/${sub}/`)) { res.writeHead(404); return res.end('outside sub-folder (root-relative URL?)'); }
    p = p.slice(sub.length + 2) || indexFile;
    if (p === 'index.html') p = indexFile;
    const f = join(dir, p);
    if (!f.startsWith(dir) || !existsSync(f) || statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(readFileSync(f));
  });
}
let chromium;
for (const from of [process.cwd() + '/', import.meta.url, () => execSync('npm root -g').toString().trim() + '/']) {   // cwd, next to this script, global
  try { chromium = createRequire(typeof from === 'function' ? from() : from)('playwright').chromium; break; } catch { /* try the next place */ }
}
if (!chromium) { console.error('Playwright not found: npm i playwright (locally or -g)'); process.exit(2); }

const FREEZE_CSS = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important;caret-color:transparent!important}';
async function capture(page) {
  await page.addStyleTag({ content: FREEZE_CSS }).catch(() => {});
  const data = await page.evaluate(() => {
    const els = [...document.body.querySelectorAll('*')].filter((el) => !(el.tagName === 'STYLE' && el.textContent.includes('animation-play-state:paused')));
    const props = ['display', 'position', 'color', 'background-color', 'background-image', 'font-family', 'font-size', 'font-weight', 'margin', 'padding', 'width', 'height', 'opacity', 'visibility', 'z-index', 'transform'];
    const step = Math.max(1, Math.floor(els.length / 400));
    const styles = els.filter((_, i) => i % step === 0).map((el) => {
      const cs = getComputedStyle(el);
      return (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '')) + ' ' + props.map((p) => cs.getPropertyValue(p).replace(/url\("?[^)]*\/([^/)"]+)"?\)/g, 'url($1)')).join('|');
    });
    const store = (s) => { try { return Object.keys(s).sort(); } catch { return []; } };
    return {
      title: document.title,
      text: document.body.innerText.replace(/\s+/g, ' ').trim(),
      count: els.length,
      styles,
      globals: Object.getOwnPropertyNames(window).filter((n) => !window.__baseGlobals.includes(n) && n !== '__baseGlobals').sort(),
      storage: [...store(localStorage).map((k) => 'local:' + k), ...store(sessionStorage).map((k) => 'session:' + k)],
    };
  });
  return { ...data, shot: await page.screenshot({ fullPage: false, animations: 'disabled', caret: 'hide' }) };
}

async function run(browser, port) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    let seed = 42; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    window.__baseGlobals = Object.getOwnPropertyNames(window);
  });
  const T0 = new Date('2024-01-01T12:00:00Z').getTime();
  await ctx.clock.install({ time: T0 });
  await ctx.clock.pauseAt(T0 + 1);                      // time only moves when settle() advances it
  const page = await ctx.newPage();
  const errors = [], notFound = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('response', (r) => { if (r.status() === 404) notFound.push(r.url().replace(/^https?:\/\/[^/]+/, '')); });
  const settle = async (ms = wait) => { await ctx.clock.runFor(ms); await page.waitForTimeout(50); };
  await page.goto(`http://localhost:${port}/${sub}/`, { waitUntil: 'load' });
  await settle();
  const states = [{ label: 'after load', ...(await capture(page)) }];
  for (const step of actions) {
    const [cmd, sel, ...rest] = String(step).trim().split(/\s+/);
    try {
      if (cmd === 'click') await page.click(sel, { timeout: 3000 });
      else if (cmd === 'press') await page.keyboard.press(sel);
      else if (cmd === 'fill') await page.fill(sel, rest.join(' '), { timeout: 3000 });
      else if (cmd === 'hover') await page.hover(sel, { timeout: 3000 });
      else if (cmd === 'reload') await page.reload({ waitUntil: 'load' });
      else if (cmd !== 'wait') throw new Error('unknown step');
      await settle(cmd === 'wait' ? +sel : 100);
    } catch (e) { errors.push(`step "${step}": ${e.message.split('\n')[0]}`); }
    states.push({ label: `after "${step}"`, ...(await capture(page)) });
  }
  await ctx.close();
  return { states, errors, notFound };
}

const dirB = dirname(before), dirA = after;
const sB = serve(dirB, basename(before)).listen(0), sA = serve(dirA, 'index.html').listen(0);
await Promise.all([sB, sA].map((s) => new Promise((r) => s.listening ? r() : s.once('listening', r))));
const browser = await chromium.launch();
const B = await run(browser, sB.address().port);
const A = await run(browser, sA.address().port);

// pixel diff in the browser (no extra dependencies); returns changed-pixel count and a diff PNG
const pg = await browser.newPage();
const pixelDiff = (x, y) => pg.evaluate(async ([x, y]) => {
  const load = (b64) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + b64; });
  const [i1, i2] = await Promise.all([load(x), load(y)]);
  if (i1.width !== i2.width || i1.height !== i2.height) return { bad: i1.width * i1.height, png: null };
  const c = new OffscreenCanvas(i1.width, i1.height), g = c.getContext('2d');
  g.drawImage(i1, 0, 0); const d1 = g.getImageData(0, 0, c.width, c.height);
  g.drawImage(i2, 0, 0); const d2 = g.getImageData(0, 0, c.width, c.height).data;
  const o = d1.data; let bad = 0;
  for (let i = 0; i < o.length; i += 4) {
    const changed = Math.abs(o[i] - d2[i]) + Math.abs(o[i + 1] - d2[i + 1]) + Math.abs(o[i + 2] - d2[i + 2]) > 24;
    if (changed) { bad++; o[i] = 255; o[i + 1] = 0; o[i + 2] = 0; } else { const l = (o[i] + o[i + 1] + o[i + 2]) / 9 + 170; o[i] = o[i + 1] = o[i + 2] = l; }
  }
  if (!bad) return { bad, png: null };
  g.putImageData(d1, 0, 0);
  const blob = await c.convertToBlob({ type: 'image/png' });
  const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (const b of buf) s += String.fromCharCode(b);
  return { bad, png: btoa(s) };
}, [x.toString('base64'), y.toString('base64')]);

const rows = [];
const check = (name, ok, note = '') => rows.push({ name, ok, note });
const setDiff = (x, y) => ({ gone: x.filter((v) => !y.includes(v)), added: y.filter((v) => !x.includes(v)) });
check('split loads without errors', A.errors.length === 0, A.errors.slice(0, 3).join(' / '));
check('no new errors vs monolith', A.errors.filter((e) => !B.errors.includes(e)).length === 0);
check('no 404s (paths relative, files exist)', A.notFound.length === 0, [...new Set(A.notFound)].slice(0, 5).join(', '));
for (let i = 0; i < B.states.length; i++) {
  const b = B.states[i], a = A.states[i], tag = B.states.length > 1 ? ` [${i}: ${b.label}]` : '';
  check('same document.title' + tag, a.title === b.title, a.title === b.title ? '' : `${b.title} -> ${a.title}`);
  check('same visible text' + tag, a.text === b.text, a.text === b.text ? '' : `"${b.text.slice(0, 40)}" -> "${a.text.slice(0, 40)}"`);
  check('same element count' + tag, a.count === b.count, `${b.count} -> ${a.count}`);
  const st = setDiff(b.styles, a.styles);
  check('same computed styles (sampled)' + tag, st.gone.length === 0, st.gone.slice(0, 1).join(''));
  const sk = setDiff(b.storage, a.storage);
  check('same storage keys' + tag, !sk.gone.length && !sk.added.length, [...sk.gone.map((k) => '-' + k), ...sk.added.map((k) => '+' + k)].join(' '));
  const d = await pixelDiff(b.shot, a.shot);
  let note = `${d.bad} px differ`;
  if (d.bad > maxPx) {
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, `before-${i}.png`), b.shot); writeFileSync(join(outDir, `after-${i}.png`), a.shot);
    if (d.png) writeFileSync(join(outDir, `diff-${i}.png`), Buffer.from(d.png, 'base64'));
    note += ` -> ${join(outDir, `diff-${i}.png`)}`;
  }
  check(`screenshot matches (<= ${maxPx} px)` + tag, d.bad <= maxPx, note);
}
const gl = setDiff(B.states[0].globals, A.states[0].globals);
check('globals (info: modules remove globals on purpose)', true, gl.gone.length ? `no longer global: ${gl.gone.slice(0, 12).join(', ')}${gl.gone.length > 12 ? ' ...' : ''}` : 'unchanged');
await browser.close(); sB.close(); sA.close();

const w = Math.max(...rows.map((r) => r.name.length));
for (const r of rows) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name.padEnd(w)}  ${r.note}`);
const failed = rows.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
