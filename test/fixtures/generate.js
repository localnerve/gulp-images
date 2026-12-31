#!/usr/bin/env node
/**
 * Generate test fixture image files using sharp and jSquash (jxl).
 * Run from anywhere in the repo: npm run test:fixture:generate
 *
 * Creates:
 *   test/fixtures/img/sample.svg       — compact SVG (no indentation)
 *   test/fixtures/img/sample.jpg       — 200×200 JPEG
 *   test/fixtures/img/sample.png       — 200×200 PNG
 *   test/fixtures/img/hero-main-800.jpg — 800px wide JPEG (responsive naming)
 *   test/fixtures/img/hero-main-800.png — 800px wide PNG  (responsive naming)
 *   test/fixtures/img/sample.avif      — 200×200 AVIF
 *   test/fixtures/img/sample.webp      — 200×200 WebP
 *   test/fixtures/img/sample.jxl       — 512×512 JXL of seeded noise
 *
 * sample.jxl only changes when @jsquash/jxl does. The other rasters contain text,
 * so they also vary with sharp's version and your system fonts.
 *
 * Copyright (c) 2025 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import encodeJxl from '@jsquash/jxl/encode.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, 'img');

await fs.mkdir(OUT, { recursive: true });

// ── SVG ──────────────────────────────────────────────────────────────────────
// Deliberately compact / no pretty-print so the svg test can confirm file size
// GROWS when svgo is run with { js2svg: { indent: 4, pretty: true } }.
const svgContent =
  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">' +
  '<circle cx="100" cy="100" r="80" fill="#4a90e2"/>' +
  '<rect x="40" y="40" width="120" height="120" fill="none" stroke="#fff" stroke-width="4"/>' +
  '<text x="100" y="110" text-anchor="middle" fill="#fff" font-size="24">test</text>' +
  '</svg>';
await fs.writeFile(path.join(OUT, 'sample.svg'), svgContent, 'utf8');
console.log('✔ sample.svg written (%d bytes)', svgContent.length);

// ── helper: gradient PNG buffer via sharp ─────────────────────────────────────
async function makeImage(width, height, label) {
  // Build a simple coloured image with text via SVG→raster
  const svgSrc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#4a90e2"/>
      <stop offset="100%" stop-color="#7b68ee"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#g)"/>
  <rect x="10" y="10" width="${width - 20}" height="${height - 20}" fill="none" stroke="#fff" stroke-width="4"/>
  <text x="${width / 2}" y="${height / 2 + 10}" text-anchor="middle" font-size="32"
        font-family="sans-serif" font-weight="bold" fill="#fff">${label}</text>
</svg>`;
  return sharp(Buffer.from(svgSrc));
}

// ── helper: seeded random bytes (mulberry32) ──────────────────────────────────
// Same seed, same bytes, so regenerating sample.jxl gives an identical file.
function randomBytes(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) & 0xff;
  };
}

async function generateUnoptimizedJxl() {
  const width = 512;
  const height = 512;

  // 1. Generate high-entropy raw data (RGBA)
  const nextByte = randomBytes(1);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i]     = nextByte(); // R
    data[i + 1] = nextByte(); // G
    data[i + 2] = nextByte(); // B
    data[i + 3] = 255;                             // Alpha
  }

  const imageData = { data, width, height };

  // effort: 1 = fastest/least efficient encoding
  const jxlBuffer = await encodeJxl(imageData, {
    quality: 90,
    effort: 1,
    progressive: false
  });

  try {
    await fs.writeFile(path.join(OUT, 'sample.jxl'), Buffer.from(jxlBuffer));
  } catch (err) {
    console.error('Error writing sample.jxl:', err);
  }
}

// ── JPEG fixtures ─────────────────────────────────────────────────────────────
const jpeg200 = await makeImage(200, 200, 'JPEG');
await jpeg200.jpeg({ quality: 92 }).toFile(path.join(OUT, 'sample.jpg'));
console.log('✔ sample.jpg');

const jpeg800 = await makeImage(800, 600, 'JPEG 800');
await jpeg800.jpeg({ quality: 92 }).toFile(path.join(OUT, 'hero-main-800.jpg'));
console.log('✔ hero-main-800.jpg');

// ── PNG fixtures ──────────────────────────────────────────────────────────────
const png200 = await makeImage(200, 200, 'PNG');
await png200.png({ compressionLevel: 1 }).toFile(path.join(OUT, 'sample.png'));
console.log('✔ sample.png');

const png800 = await makeImage(800, 600, 'PNG 800');
await png800.png({ compressionLevel: 1 }).toFile(path.join(OUT, 'hero-main-800.png'));
console.log('✔ hero-main-800.png');

// ── Avif fixtures ──────────────────────────────────────────────────────────────
const avif200 = await makeImage(200, 200, 'AVIF');
await avif200.avif({
  quality: 50,
  speed: 10,                  // Slow speed = less optimization, 10 is max to create bigger file
  effort: 0,                  // Lowest CPU effort for optimization
  chromaSubsampling: '4:4:4'  // No color compression
}).toFile(path.join(OUT, 'sample.avif'));
console.log('✔ sample.avif');

// ── Webp fixtures ──────────────────────────────────────────────────────────────
const webp200 = await makeImage(200, 200, 'WEBP');
await webp200.webp({ quality: 90, lossless: false }).toFile(path.join(OUT, 'sample.webp'));
console.log('✔ sample.webp');

// ── Jpeg-xl fixtures ──────────────────────────────────────────────────────────────
await generateUnoptimizedJxl();
console.log('✔ sample.jxl');

console.log('\nAll fixtures written to', OUT);
