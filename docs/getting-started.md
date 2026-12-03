# Getting started

@localnerve/gulp-images exports object-mode `Transform` streams that operate on **Vinyl-like file objects**. Any runner that can feed such files through a stream works: [`node-build-stream`](https://www.npmjs.com/package/node-build-stream), gulp, or plain `node:stream`.

## Installation

```bash
npm install @localnerve/gulp-images
```

Requires Node.js ≥ 20. **No system dependencies** — every raster codec is a [jSquash](https://github.com/jamsinclair/jSquash) WASM module, so `npm install` is the entire setup (no native toolchain, no container prerequisites).

Optionally pair with a runner:

```bash
npm install node-build-stream   # zero-dep gulp-compatible runner (Node >= 24)
# or: npm install gulp          # classic gulp also works
```

## 1. Initialize the WASM codecs (required)

All `optimize` and `transform` operations rely on WASM codecs that must be initialized **once, before any pipeline runs**. If you skip this step, codec calls throw at call time (not import time).

```js
import { initWasmModules } from '@localnerve/gulp-images';

await initWasmModules();                        // uses process.cwd(), falling back to the package's own location
await initWasmModules('/path/to/monorepo/root'); // explicit base path (monorepos, pnpm workspaces)
```

This compiles and registers the jSquash decode/encode modules for avif, jpeg, jxl, png (oxipng), and webp — automatically selecting the SIMD webp encoder when your runtime supports it.

## 2. Build a pipeline

### With `node-build-stream` (recommended)

```js
// build.mjs
import { task, series, src, dest } from 'node-build-stream';
import { initWasmModules, optimize, responsive, transform } from '@localnerve/gulp-images';

await initWasmModules();

const settings = {
  prod: true,
  webpOptions:      { quality: 80 },
  avifOptions:      { quality: 80, speed: 6 },
  jxlOptions:       { quality: 80 },
  mozjpegOptions:   { quality: 80 },
  oxipngOptions:    { level: 2 },
  svgoOptions:      {},
  responsiveConfig: {} // see responsive.md
};

const output = {}; // optional — receives image metadata from responsive + transform

task('images', () =>
  src('src/images/**')
    .pipe(responsive.responsive(settings, output)) // generate size variants (no-op if config empty)
    .pipe(optimize.svg(settings))                  // svgo
    .pipe(optimize.jpeg(settings))                 // mozjpeg
    .pipe(optimize.png(settings))                  // oxipng
    .pipe(optimize.webp(settings))                 // libwebp
    .pipe(optimize.avif(settings))                 // libavif
    .pipe(optimize.jxl(settings))                  // libjxl
    .pipe(transform.toWebp(settings, output))      // transcode raster → .webp
    .pipe(dest('dist/images'))
);

export default series('images');
```

A complete runnable build lives in [../examples/node-build-stream/](../examples/node-build-stream/).

### With gulp

Same transforms, different I/O layer:

```js
import gulp from 'gulp';
import { initWasmModules, optimize, transform } from '@localnerve/gulp-images';

await initWasmModules();

const settings = { prod: true, webpOptions: { quality: 80 } };

export const images = () =>
  gulp.src('src/images/**')
    .pipe(optimize.jpeg(settings))
    .pipe(transform.toWebp(settings))
    .pipe(gulp.dest('dist/images'));
```

See [../examples/gulp/](../examples/gulp/).

### Vanilla streams (no runner)

Any code that produces Vinyl-like objects works:

```js
import { Transform, Readable } from 'node:stream';
import Vinyl from 'vinyl';
import fs from 'node:fs/promises';
import path from 'node:path';
import { initWasmModules, transform } from '@localnerve/gulp-images';

await initWasmModules();

// Write each output file to disk (a tiny "dest" for runner-less code)
const toDisk = new Transform({
  objectMode: true,
  transform: (file, enc, next) =>
    fs.writeFile(file.path, file.contents).then(() => next(null, file))
});

// Build a Vinyl file from disk — the unit these transforms consume and emit
const input = new Vinyl({
  cwd: process.cwd(), base: 'src', path: path.join('src', 'hero.jpg'),
  contents: await fs.readFile(path.join('src', 'hero.jpg'))
});

Readable.from([input])                              // wrap in a readable stream
  .pipe(transform.toWebp({ webpOptions: { quality: 80 } })) // renames to hero.webp
  .pipe(toDisk);
```

## TypeScript

Type declarations ship with the package (generated from JSDoc). Shared types import from the `./utils` subpath:

```ts
import type { Settings, OutputMetadata } from '@localnerve/gulp-images/utils';

const settings: Settings = { prod: true, webpOptions: { quality: 80 } };
const output: OutputMetadata = {};
```

## Next steps

- [API reference](./api.md) — every export, parameter, and settings key
- [Responsive images](./responsive.md) — size generation + metadata output
- [../examples/](../examples/) — runnable builds for each runner style
