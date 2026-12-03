/**
 * @localnerve/gulp-images × classic gulp — the same transforms, different I/O layer.
 *
 * Run from this directory:  npm install && npm run build   (= npx gulp)
 *
 * Copyright (c) 2026 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import path from 'node:path';
import gulp from 'gulp';
import { initWasmModules, optimize, responsive, transform } from '@localnerve/gulp-images';

await initWasmModules(); // required once before any pipeline — loads the WASM codecs

// The repo's test fixtures double as sample images; point this at your own
// image directory in real use (e.g. gulp.src('src/images/**', { encoding: false })).
const IMAGES_DIR = path.resolve(import.meta.dirname, '../../test/fixtures/img');

const settings = {
  prod: true,            // optimizers are no-ops unless this is true
  mozjpegOptions:   { quality: 80 },
  webpOptions:      { quality: 80 },
  responsiveConfig: {
    'hero-main-800.jpg': [
      { width: 400, quality: 70, rename: { suffix: '-400' } },
      { width: 200, quality: 65, rename: { suffix: '-200' } }
    ]
  }
};

const output = {}; // optional — images record their own metadata here

export const images = () =>
  gulp.src('*', { cwd: IMAGES_DIR, encoding: false }) // encoding:false → Buffer contents (gulp defaults to utf8)
    .pipe(responsive.responsive(settings, output)) // size variants
    .pipe(optimize.jpeg(settings))                 // mozjpeg
    .pipe(transform.toWebp(settings, output))      // transcode raster → .webp
    .pipe(gulp.dest('dist/images'));

// gulp registers named exports after the module evaluates, so the default task
// must be a function that runs the series at call time (gulp 4/5 ESM pattern).
export default async function main() {
  await gulp.series('images')();
}
