/* Copy the letterpress book into public/portafolio so the atlas can link into
   the real chapters from the same deploy. Source of truth stays ../Portafolio. */

import { cp, rm, mkdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '..', '..', 'Portafolio');
const dst = resolve(here, '..', 'public', 'portafolio');

try {
  await stat(src);
} catch {
  console.warn(`[copy-portfolio] source not found at ${src} — skipping.`);
  process.exit(0);
}

await rm(dst, { recursive: true, force: true });
await mkdir(dst, { recursive: true });
await cp(src, dst, { recursive: true });
console.log(`[copy-portfolio] ${src} -> ${dst}`);
