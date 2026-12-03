/**
 * @localnerve/gulp-images × node-build-stream — the recommended setup.
 *
 * Run from this directory:  npm install && npm run build
 *
 * Reads every image in the repo's test fixtures (see IMAGES_GLOB below — point
 * it at your own image directory in real use), generates responsive variants
 * (for the hero images), re-encodes each format with its WASM optimizer,
 * transcodes all rasters to WebP, writes the result to dist/images/ and prints
 * the collected image metadata.
 *
 * Copyright (c) 2026 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import path from 'node:path';
import { task, series, src, dest } from 'node-build-stream';
import { initWasmModules, optimize, responsive, transform } from '@localnerve/gulp-images';

await initWasmModules(); // required once before any pipeline — loads the WASM codecs

const settings = {
  prod: true,            // optimizers are no-ops unless this is true
  webpOptions:      { quality: 80 },
  avifOptions:      { quality: 80, speed: 6 },
  jxlOptions:       { quality: 80 },
  mozjpegOptions:   { quality: 80 },
  oxipngOptions:    { level: 2 },
  svgoOptions:      {},
  responsiveConfig: {
    // Keyed by original filename; each entry becomes a size variant.
    'hero-main-800.jpg': [
      { width: 400, quality: 70, rename: { suffix: '-400' } },
      { width: 200, quality: 65, rename: { suffix: '-200' } }
    ],
    'hero-main-800.png': [
      { width: 300, rename: { suffix: '-300' } }
    ]
  }
};

const output = {}; // optional — images record their own metadata here

// The repo's test fixtures double as sample images; point this at your own
// image directory in real use (e.g. src('src/images/**')).
const IMAGES_DIR = path.resolve(import.meta.dirname, '../../test/fixtures/img');

task('images', () => {
  const stream = src('*', { cwd: IMAGES_DIR })
    .pipe(responsive.responsive(settings, output)) // size variants (no-op files pass through)
    .pipe(optimize.svg(settings))                  // svgo
    .pipe(optimize.jpeg(settings))                 // mozjpeg
    .pipe(optimize.png(settings))                  // oxipng
    .pipe(optimize.webp(settings))                 // libwebp
    .pipe(optimize.avif(settings))                 // libavif
    .pipe(optimize.jxl(settings))                  // libjxl
    .pipe(transform.toWebp(settings, output))      // transcode raster → .webp
    .pipe(dest('dist/images'));

  stream.on('finish', () => {
    console.log('\nImage metadata (output[key][width]):');
    console.log(JSON.stringify(output, null, 2));
  });

  return stream;
});

export default series('images');
