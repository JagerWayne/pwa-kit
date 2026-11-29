// Fails if any template placeholder (__UPPER_SNAKE__) is left in a project.   node check-placeholders.mjs [dir]
// Skips .git, node_modules, vendor/ and binary files. Exit code 1 when something is left.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, extname } from 'node:path';

const root = resolve(process.argv[2] || '.');
const SKIP = new Set(['.git', 'node_modules', 'vendor', 'verify-split-out']);
const TEXT = new Set(['.html', '.htm', '.css', '.js', '.mjs', '.json', '.webmanifest', '.md', '.txt', '.svg', '.xml']);
const RE = /__[A-Z][A-Z0-9_]*[A-Z0-9]__/g;
const hits = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { walk(p); continue; }
    if (!TEXT.has(extname(name).toLowerCase())) continue;
    readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
      for (const m of line.matchAll(RE)) hits.push(`${relative(root, p)}:${i + 1}  ${m[0]}`);
    });
  }
})(root);
if (hits.length) { console.log(hits.join('\n') + `\n\n${hits.length} placeholder(s) left`); process.exit(1); }
console.log('No placeholders left');
