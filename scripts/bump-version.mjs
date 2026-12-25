// Sets the version. package.json is the only source; the app and the release read it from there.
// Usage: node scripts/bump-version.mjs 1.2.3
import { execFileSync } from 'node:child_process';

const version = process.argv[2] ?? '';
if (!/^\d+\.\d+\.\d+(-[a-z]+\.\d+)?$/.test(version)) {
  console.error('Aufruf: node scripts/bump-version.mjs X.Y.Z');
  process.exit(1);
}
execFileSync('npm', ['version', version, '--no-git-tag-version'], { stdio: 'inherit', shell: process.platform === 'win32' });
