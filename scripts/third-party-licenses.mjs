// Writes the license texts of all shipped packages to public/third-party-licenses.txt.
// Usage: node scripts/third-party-licenses.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const options = { encoding: 'utf8', shell: process.platform === 'win32' };
const folders = execFileSync('npm', ['ls', '--omit=dev', '--all', '--parseable'], options).trim().split('\n').slice(1);
const packages = new Map();
for (const folder of folders) {
  if (!existsSync(join(folder, 'package.json'))) continue; // optional package for another platform
  const { name, version, license } = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
  const file = readdirSync(folder).find((f) => /^licen[cs]e/i.test(f));
  const text = file ? readFileSync(join(folder, file), 'utf8').trim() : '(Das Paket enthält keinen eigenen Lizenztext.)';
  packages.set(`${name} ${version}`, `${name} ${version} – ${license}\n\n${text}`);
}
const line = '\n\n' + '='.repeat(80) + '\n\n';
const intro = 'Curricu:lr Planer – Lizenzen fremder Bestandteile';
const texts = [...packages].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, text]) => text);
writeFileSync('public/third-party-licenses.txt', [intro, ...texts].join(line) + '\n');
console.log(`${texts.length} Pakete`);
