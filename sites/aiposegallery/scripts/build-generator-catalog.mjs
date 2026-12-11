// The full pose library is the source of truth; this compact projection keeps
// detail-page prose out of the generator's browser bundle.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { POSES, POSE_CATEGORIES, poses } from '../src/site/pose-library.ts';

const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== '--check')) {
  throw new Error('Usage: node scripts/build-generator-catalog.mjs [--check]');
}
const catalogs = [
  ['pose-generator-catalog.json', poses],
  ['pose-route-catalog.json', {
    poses: POSES.map(({ id, slug, name, category, title, summary, alt, tags, source, prompt }) => ({
      id, slug, name, category, title, summary, alt, tags, source, isFemale: /\badult woman\b/i.test(prompt),
    })),
    categories: POSE_CATEGORIES.map(({ slug, category, title, shortDescription }) => ({ slug, category, title, shortDescription })),
  }],
];
for (const [name, data] of catalogs) {
  const destination = fileURLToPath(new URL(`../src/site/${name}`, import.meta.url));
  const expected = `${JSON.stringify(data, null, 2)}\n`;
  if (args[0] === '--check') {
    const actual = await readFile(destination, 'utf8').catch(() => '');
    if (actual !== expected) throw new Error(`${name} is stale. Run node scripts/build-generator-catalog.mjs`);
    console.log(`${name} matches the pose library`);
  } else {
    await writeFile(destination, expected);
    console.log(`Wrote ${name}`);
  }
}
