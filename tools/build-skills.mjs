// Builds self-contained skill zips for claude.ai / Cowork upload.   node tools/build-skills.mjs
// Each zip holds one folder: SKILL.md + reference/ (the command procedures) + templates/ (copied from the plugin),
// so the repo keeps a single copy of every template. Output: dist/<skill>.zip (needs the `zip` command).
import { cpSync, mkdirSync, rmSync, mkdtempSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const plugin = join(root, 'plugins/pwa-kit');
const SKILLS = {
  'pwa-kit-split': { reference: ['split.md'], templates: ['split'] },
  'pwa-kit-pwa': { reference: ['pwa.md', 'pwa-check.md', 'pwa-release.md'],
    templates: ['sw.js', 'pwa-client.js', 'pwa-ui.html', 'share.js', 'manifest.webmanifest', 'version.js', 'files.js', 'make-sizes.mjs', 'check-deps.mjs', 'verify-pwa.mjs', 'README.md'] },
};
const dist = join(root, 'dist');
mkdirSync(dist, { recursive: true });
for (const [name, spec] of Object.entries(SKILLS)) {
  const stage = mkdtempSync(join(tmpdir(), 'skill-')), dir = join(stage, name);
  cpSync(join(plugin, 'skills', name, 'SKILL.md'), join(dir, 'SKILL.md'));
  for (const f of spec.reference) cpSync(join(plugin, 'commands', f), join(dir, 'reference', f));
  for (const t of spec.templates) cpSync(join(plugin, 'templates', t), join(dir, 'templates', t), { recursive: true });
  cpSync(join(root, 'LICENSE'), join(dir, 'LICENSE'));
  const zip = join(dist, name + '.zip');
  if (existsSync(zip)) rmSync(zip);
  execFileSync('zip', ['-qrX', zip, name], { cwd: stage });
  rmSync(stage, { recursive: true });
  console.log('built dist/' + name + '.zip');
}
