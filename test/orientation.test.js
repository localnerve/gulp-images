/**
 * Tests for image orientation — @localnerve/gulp-images
 *
 * sharp is the independent reference: it writes the rotated files, and its
 * autoOrient() gives the expected pixels.
 *
 * Copyright (c) 2026 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import Vinyl from 'vinyl';
import { jpeg } from '../src/optimize/index.js';
import { responsive } from '../src/responsive/index.js';
import { toWebp } from '../src/transform/index.js';
import { decodeAvif, decodeJpeg, decodePng, decodeWebp } from '../src/utils.js';
import { pipeFile } from './helpers.js';

// A different color in each corner, so every rotation and mirror looks different
const width = 48;
const height = 32;
const pixels = Buffer.alloc(width * height * 3);
for (let y = 0; y < height; y += 1) {
  for (let x = 0; x < width; x += 1) {
    const right = x >= width / 2;
    const bottom = y >= height / 2;
    pixels.set([right ? 220 : 30, bottom ? 220 : 30, right && bottom ? 220 : 30], (y * width + x) * 3);
  }
}
const source = orientation => sharp(pixels, { raw: { width, height, channels: 3 } }).withMetadata({ orientation });

/** Fail if any channel differs from the reference by more than a lossy codec would cause */
function assertSamePixels(image, reference, tolerance) {
  assert.equal(`${image.width}x${image.height}`, `${reference.info.width}x${reference.info.height}`);
  // Sample the middle of each quarter, away from edges that lossy codecs blur
  for (const [fx, fy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
    const at = (Math.floor(image.height * fy) * image.width + Math.floor(image.width * fx)) * 4;
    for (let c = 0; c < 3; c += 1) {
      assert.ok(Math.abs(image.data[at + c] - reference.data[at + c]) <= tolerance, `pixel at ${fx},${fy}`);
    }
  }
}

const formats = {
  avif: [decodeAvif, { quality: 90, chromaSubsampling: '4:4:4' }],
  jpeg: [decodeJpeg, { quality: 95, chromaSubsampling: '4:4:4' }],
  png: [decodePng, {}],
  webp: [decodeWebp, { lossless: true }]
};

describe('orientation', () => {
  for (const [format, [decode, options]] of Object.entries(formats)) {
    for (let orientation = 1; orientation <= 8; orientation += 1) {
      it(`${format} orientation ${orientation} decodes upright`, async () => {
        const encoded = await source(orientation).toFormat(format, options).toBuffer();
        const reference = await sharp(encoded).autoOrient().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        assertSamePixels(await decode(encoded), reference, 12);
      });
    }
  }

  it('treats damaged EXIF as upright', async () => {
    const encoded = await source(6).jpeg().toBuffer();
    encoded.fill(0xff, encoded.indexOf('Exif') + 10, encoded.indexOf('Exif') + 14); // IFD offset out of range
    const image = await decodeJpeg(encoded);
    assert.equal(image.width, width);
  });

  it('comes out upright from optimize, transform and responsive', async () => {
    const contents = await source(6).jpeg().toBuffer();
    const file = () => new Vinyl({ cwd: '/', base: '/', path: '/photo.jpg', contents });
    const results = await Promise.all([
      pipeFile(jpeg({ prod: true }), file()),
      pipeFile(toWebp({}), file()),
      pipeFile(responsive({ responsiveConfig: { 'photo.jpg': { width: 16 } } }), file())
    ]);
    const sizes = await Promise.all(results.map(async result => {
      const meta = await sharp(result.contents).metadata();
      return `${meta.width}x${meta.height} ${meta.orientation}`;
    }));
    assert.deepEqual(sizes, ['32x48 undefined', '32x48 undefined', '16x24 undefined']);
  });
});
