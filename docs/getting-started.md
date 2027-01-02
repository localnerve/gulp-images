# Getting started

@localnerve/gulp-images exports object-mode `Transform` streams that operate on **Vinyl-like file objects**. Any runner that can feed such files through a stream works: [`node-build-stream`](https://www.npmjs.com/package/node-build-stream), gulp, or plain `node:stream`.

## Installation

```bash
npm install @localnerve/gulp-images
```

Requires Node.js ≥ 22.24. **No system dependencies** — every raster codec is a [jSquash](https://github.com/jamsinclair/jSquash) WASM module, so `npm install` is the entire setup (no native toolchain, no container prerequisites).

Optionally pair with a runner:

```bash
npm install node-build-stream   # zero-dep gulp-compatible runner (Node >= 24)
# or: npm install gulp          # classic gulp also works
```

## Build a pipeline

There is no initialization step: each codec loads its WASM the first time it is used. To encode avif, jxl and png with several threads, set [`threads`](./api.md#settingsthreads) in your settings.

### With `node-build-stream` (recommended)

```js
// build.mjs
import { task, series, src, dest } from 'node-build-stream';
import { optimize, responsive, transform } from '@localnerve/gulp-images';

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
    .pipe(optimize.svg(settings))                  // svgtidy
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
import { optimize, transform } from '@localnerve/gulp-images';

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
import { transform } from '@localnerve/gulp-images';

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

## Upgrading from 1.x

2.0 moves to the jSquash majors that load their own WASM, so `initWasmModules()` is gone.

- Use Node.js 22.24 or later.
- Delete the `initWasmModules` import and every call to it. This includes calls with a base path: codecs now resolve from their own packages, in monorepo and symlinked installs too.
- Expect different `.jxl` output at the same `jxlOptions`. libjxl moved from a 2022 build to v0.13.0, and `quality` below 30 uses its new scale. Check any quality settings you tuned.
- `responsive` now resizes with WASM instead of sharp, so nothing native is installed. Check these if you use it:
  - Effects such as `blur`, `sharpen` and `grayscale`, `crop` strategies, and GIF, TIFF or SVG input are gone. Unsupported options throw. See the [supported options](./responsive.md#options).
  - Colors change if you're coming from a version before 1.0.5. Those stretched the contrast of every resized image by mistake. 2.0 keeps the source's colors.
  - PNG variants are lossless. 1.x reduced them to a palette of up to 256 colors, so photos saved as PNG get larger.
  - Resizing is slower than native sharp.
- Rotated photos now come out upright. If you turned them yourself afterwards, remove that step.
- Bundling your build script into one file? Keep `@jsquash/*` external so the codecs can find their `.wasm` files.

## Upgrading from 2.x

3.0 optimizes SVGs with [svgtidy](https://github.com/honkinglin/svgtidy), a WASM optimizer, instead of svgo.

- Keep using `svgoOptions`. svgo-style `plugins`, including `preset-default` with `overrides`, still work.
- Remove these from `svgoOptions`. They now cause an error:
  - custom plugins
  - `prefixIds` with a function (a string `prefix` works)
  - `removeAttributesBySelector`
  - every `js2svg` setting except `pretty`, and `datauri`
- Expect different output from the same SVG. Compare your images after upgrading.
- Delete any `css-select`, `css-what` or `domutils` overrides you added for svgo.
- Bundling your build script into one file? Keep `svgtidy` external too.

See [`svgoOptions`](./codec-options.md#svgooptions) for what is supported.

## Next steps

- [Codec options](./codec-options.md) — tune quality, size and speed for each format
- [API reference](./api.md) — every export, parameter, and settings key
- [Responsive images](./responsive.md) — size generation + metadata output
- [../examples/](../examples/) — runnable builds for each runner style
