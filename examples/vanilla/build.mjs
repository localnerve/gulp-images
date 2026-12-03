/**
 * @localnerve/gulp-images × plain node:stream + vinyl — no task runner.
 *
 * Run from this directory:  npm install && npm run build   (= node build.mjs)
 *
 * Proves the library is just object-mode streams: we hand-build Vinyl files
 * from the repo's test fixtures (point INPUT_DIR at your own image directory
 * in real use), push them through a Readable, pipe the transforms, and write
 * outputs with a ~6-line Transform that stands in for any runner's dest().
 *
 * Copyright (c) 2026 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import { Readable, Transform } from 'node:stream';
import fs from 'node:fs/promises';
import path from 'node:path';
import Vinyl from 'vinyl';
import { initWasmModules, optimize, responsive, transform } from '@localnerve/gulp-images';

await initWasmModules(); // required once before any pipeline — loads the WASM codecs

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

// Build a Vinyl file from disk — the unit these transforms consume and emit.
async function toVinyl(absPath) {
  const contents = await fs.readFile(absPath);
  return new Vinyl({ cwd: process.cwd(), base: path.dirname(absPath), path: absPath, contents });
}

// A tiny "dest": write each file to dist/images/ (flat layout → basename is enough).
const destDir = path.join(process.cwd(), 'dist', 'images');
let written = 0;
const toDisk = new Transform({
  objectMode: true,
  transform: (file, enc, next) => {
    fs.mkdir(destDir, { recursive: true })
      .then(() => fs.writeFile(path.join(destDir, file.basename), file.contents))
      .then(() => { written += 1; return next(null, file); })
      .catch(next);
  }
});

// The repo's test fixtures double as sample images; point this at your own
// image directory in real use.
const inputDir = path.resolve(import.meta.dirname, '../../test/fixtures/img');
const names = await fs.readdir(inputDir);
const files = await Promise.all(
  names.filter(n => !n.startsWith('.')).map(n => toVinyl(path.join(inputDir, n)))
);

Readable.from(files)
  .pipe(responsive.responsive(settings, output)) // size variants
  .pipe(optimize.jpeg(settings))                 // mozjpeg
  .pipe(transform.toWebp(settings, output))      // transcode raster → .webp
  .pipe(toDisk)
  .on('finish', () => {
    console.log(`\nWrote ${written} files to dist/images/`);
    console.log('Image metadata (output[key][width]):');
    console.log(JSON.stringify(output, null, 2));
  })
  .on('error', err => { console.error(err); process.exitCode = 1; });
