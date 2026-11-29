// Minimal test suite: node tests/run.mjs   (needs Playwright; no other dependencies)
import { cpSync, mkdtempSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const split = join(here, '../plugins/pwa-kit/templates/split');
let failed = 0;
const node = (args, cwd) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
const test = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`); if (!ok) { failed++; if (detail) console.log(detail.replace(/^/gm, '      ')); } };

for (const fx of readdirSync(join(here, 'fixtures'))) {
  const dir = mkdtempSync(join(tmpdir(), `split-${fx}-`));
  cpSync(join(here, 'fixtures', fx), dir, { recursive: true });
  const s = node([join(split, 'split-monolith.mjs'), 'index.html'], dir);
  test(`${fx}: split runs`, s.status === 0, s.stderr);
  const html = readFileSync(join(dir, 'index.html'), 'utf8');
  test(`${fx}: no inline code left`, !/<style[\s>]/.test(html) && !/<script(?![^>]*\b(src|importmap)\b)[^>]*>\s*\S/.test(html.replace(/<!--[\s\S]*?-->/g, '')));
  const acts = existsSync(join(dir, 'actions.json')) ? ['--actions', 'actions.json'] : [];
  const v = node([join(split, 'verify-split.mjs'), 'index.monolith.html', '.', '--sub', fx, ...acts], dir);
  test(`${fx}: verify-split passes${acts.length ? ' with actions' : ''}`, v.status === 0, v.stdout + v.stderr);

  if (fx === 'paths') {
    const css = readFileSync(join(dir, 'css/styles.css'), 'utf8'), js = readFileSync(join(dir, 'js/module-1.js'), 'utf8');
    test('paths: css url()/@import rewritten, data: URL kept', css.includes('url(../img/bg.png)') && css.includes('@import "../extra.css"') && css.includes('url("data:'));
    test('paths: module imports rewritten', (js.match(/'\.\.\/lib\/greet\.js'/g) || []).length === 2);
    test('paths: report lists inline style', /Inline style="" attributes \(1\)/.test(readFileSync(join(dir, 'SPLIT-REPORT.md'), 'utf8')));
  }
  if (fx === 'counter') {   // the verifier must catch a small visual regression
    writeFileSync(join(dir, 'css/styles.css'), readFileSync(join(dir, 'css/styles.css'), 'utf8').replace('rgb(255, 255, 255)', 'rgb(255, 80, 80)'));
    const bad = node([join(split, 'verify-split.mjs'), 'index.monolith.html', '.', '--sub', fx, '--out', 'out'], dir);
    test('counter: recoloured heading is caught', bad.status === 1 && /FAIL\s+screenshot/.test(bad.stdout), bad.stdout + bad.stderr);
    test('counter: diff.png written', existsSync(join(dir, 'out/diff-0.png')));
  }
}

const sk = node([join(split, 'check-placeholders.mjs'), join(split, 'skeleton')]);
test('check-placeholders flags the skeleton', sk.status === 1 && sk.stdout.includes('__APP_NAME__'));
const body = (f) => readFileSync(join(here, '..', f), 'utf8').split('\n').slice(1).join('\n');
test('AGENTS.md and CLAUDE.md in sync', body('AGENTS.md') === body('CLAUDE.md'));

console.log(failed ? `\n${failed} test(s) failed` : '\nAll tests passed');
process.exit(failed ? 1 : 0);
