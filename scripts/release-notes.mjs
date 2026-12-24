// Prints the changelog section of a version. Fails if package.json or the changelog do not match the tag.
// Usage: node scripts/release-notes.mjs v1.2.3
import { readFileSync } from 'node:fs';

const version = (process.argv[2] ?? '').replace(/^v/, '');
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
if (pkg.version !== version) {
  console.error(`package.json nennt ${pkg.version}, der Tag ${version}.`);
  process.exit(1);
}
const section = readFileSync('CHANGELOG.md', 'utf8')
  .split(/^(?=## \[)/m)
  .find((part) => part.startsWith(`## [${version}]`));
if (!section) {
  console.error(`CHANGELOG.md hat keinen Abschnitt für ${version}.`);
  process.exit(1);
}
console.log(section.split('\n').slice(1).join('\n').replace(/\n---\s*$/, '').trim());
