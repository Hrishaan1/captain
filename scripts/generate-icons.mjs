import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'public');

const jobs = [
  ['favicon.svg', 'pwa-192x192.png', 192],
  ['favicon.svg', 'pwa-512x512.png', 512],
  ['favicon.svg', 'apple-touch-icon.png', 180],
  ['icon-maskable.svg', 'pwa-maskable-192x192.png', 192],
  ['icon-maskable.svg', 'pwa-maskable-512x512.png', 512],
];

for (const [source, target, size] of jobs) {
  const svg = await readFile(path.join(publicDir, source));
  await sharp(svg, { density: 384 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(path.join(publicDir, target));
}

console.log(`Generated ${jobs.length} PWA icons.`);
