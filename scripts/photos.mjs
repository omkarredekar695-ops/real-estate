// Scans frontend/public/photos for licensed photographs, writes photos/manifest.json and reports gaps.
// Slot names come from src/site/photos.js. Accepts .webp, .jpg, .jpeg (first found, in that order).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'photos');
const src = fs.readFileSync(path.resolve(dir, '..', '..', 'src', 'site', 'photos.js'), 'utf8');
const block = src.slice(src.indexOf('export const SLOTS'), src.indexOf('/** legacy'));
const slots = [...block.matchAll(/^\s*'([a-z-]+)':\s*'([^']*)'/gm)].map(m => [m[1], m[2]]);

fs.mkdirSync(dir, { recursive: true });
const files = {}, missing = [];
for (const [slot, desc] of slots) {
  const hit = ['webp', 'jpg', 'jpeg'].map(e => `${slot}.${e}`).find(f => fs.existsSync(path.join(dir, f)));
  if (hit) files[slot] = hit; else missing.push([slot, desc]);
}
fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ files }, null, 2) + '\n');
console.log(`photos: ${Object.keys(files).length}/${slots.length} slots filled (public/photos/manifest.json)`);
if (missing.length) {
  console.log('missing (the nearest related photo, or a neutral placeholder, is shown instead):');
  for (const [s, d] of missing) console.log(`  ${s}.jpg  - ${d}`);
}
