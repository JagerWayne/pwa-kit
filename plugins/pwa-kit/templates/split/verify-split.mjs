// Proves a split app behaves like the monolith.   node verify-split.mjs <before.html> <after-dir> [--sub app] [--size 1280x720] [--wait 800]
// Serves both from a sub-folder (like GitHub Pages: /<sub>/), loads each in headless Chromium and compares:
// page errors and console errors, document.title, visible text, element count, computed styles of every element
// (sampled), the set of global names, storage keys written on load, and a pixel screenshot diff.
// Needs Playwright (preinstalled in Claude Code cloud sessions). Exit code 1 on any difference.
// Animations, timers and Math.random() can make a page differ between two loads: freeze them with --wait 0 and
// read the differences as hints, not proof.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, extname, resolve, dirname, basename } from 'node:path';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const args = process.argv.slice(2);
const pos = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] || '').startsWith('--'));
if (pos.length < 2) { console.error('usage: node verify-split.mjs <before.html> <after-dir> [--sub app]'); process.exit(2); }
const before = resolve(pos[0]), after = resolve(pos[1]);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const sub = opt('sub', 'app'), wait = +opt('wait', 800);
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
try { chromium = createRequire(process.cwd() + '/')('playwright').chromium; } catch { chromium = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright').chromium; }

async function snapshot(browser, port) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {                       // make two loads comparable
    let seed = 42; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    window.__baseGlobals = Object.getOwnPropertyNames(window);
  });
  const page = await ctx.newPage();
  const errors = [], notFound = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('response', (r) => { if (r.status() === 404) notFound.push(r.url().replace(/^https?:\/\/[^/]+/, '')); });
  await page.goto(`http://localhost:${port}/${sub}/`, { waitUntil: 'load' });
  await page.waitForTimeout(wait);
  const data = await page.evaluate(() => {
    const els = [...document.body.querySelectorAll('*')];
    const props = ['display', 'position', 'color', 'background-color', 'font-family', 'font-size', 'font-weight', 'margin', 'padding', 'width', 'height', 'opacity', 'visibility', 'z-index', 'transform'];
    const step = Math.max(1, Math.floor(els.length / 400));
    const styles = els.filter((_, i) => i % step === 0).map((el) => {
      const cs = getComputedStyle(el);
      return (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '')) + ' ' + props.map((p) => cs.getPropertyValue(p)).join('|');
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
  const shot = await page.screenshot({ fullPage: false });
  await ctx.close();
  return { ...data, errors, notFound, shot };
}

const dirB = dirname(before), dirA = after;
const sB = serve(dirB, basename(before)).listen(0), sA = serve(dirA, 'index.html').listen(0);
await Promise.all([sB, sA].map((s) => new Promise((r) => s.listening ? r() : s.once('listening', r))));
const browser = await chromium.launch();
const b = await snapshot(browser, sB.address().port);
const a = await snapshot(browser, sA.address().port);

// pixel diff via a canvas in the browser (no extra dependencies)
const pg = await browser.newPage();
const diff = await pg.evaluate(async ([x, y]) => {
  const load = (b64) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + b64; });
  const [i1, i2] = await Promise.all([load(x), load(y)]);
  if (i1.width !== i2.width || i1.height !== i2.height) return 1;
  const px = (img) => { const c = new OffscreenCanvas(img.width, img.height); const g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, img.width, img.height).data; };
  const d1 = px(i1), d2 = px(i2); let bad = 0;
  for (let i = 0; i < d1.length; i += 4) if (Math.abs(d1[i] - d2[i]) + Math.abs(d1[i + 1] - d2[i + 1]) + Math.abs(d1[i + 2] - d2[i + 2]) > 24) bad++;
  return bad / (d1.length / 4);
}, [b.shot.toString('base64'), a.shot.toString('base64')]);
await browser.close(); sB.close(); sA.close();

const rows = [];
const check = (name, ok, note = '') => rows.push({ name, ok, note });
const setDiff = (x, y) => ({ gone: x.filter((v) => !y.includes(v)), added: y.filter((v) => !x.includes(v)) });
check('split loads without errors', a.errors.length === 0, a.errors.slice(0, 3).join(' / '));
check('no new errors vs monolith', a.errors.filter((e) => !b.errors.includes(e)).length === 0);
check('no 404s (paths relative, files exist)', a.notFound.length === 0, a.notFound.slice(0, 5).join(', '));
check('same document.title', a.title === b.title, `${b.title} -> ${a.title}`);
check('same visible text', a.text === b.text, a.text === b.text ? '' : `${b.text.length} -> ${a.text.length} chars`);
check('same element count', a.count === b.count, `${b.count} -> ${a.count}`);
const st = setDiff(b.styles, a.styles);
check('same computed styles (sampled)', st.gone.length === 0, st.gone.slice(0, 2).join(' || '));
const gl = setDiff(b.globals, a.globals);
check('globals (info: modules remove globals on purpose)', true, gl.gone.length ? `no longer global: ${gl.gone.slice(0, 12).join(', ')}${gl.gone.length > 12 ? ' ...' : ''}` : 'unchanged');
const sk = setDiff(b.storage, a.storage);
check('same storage keys written on load', !sk.gone.length && !sk.added.length, [...sk.gone.map((k) => '-' + k), ...sk.added.map((k) => '+' + k)].join(' '));
check('screenshot matches (<0.5% pixels differ)', diff < 0.005, (diff * 100).toFixed(2) + '%');

const w = Math.max(...rows.map((r) => r.name.length));
for (const r of rows) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name.padEnd(w)}  ${r.note}`);
const failed = rows.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
