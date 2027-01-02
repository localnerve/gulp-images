# @localnerve/gulp-images

> **Streaming image processing for JavaScript builds — WASM-based, modern codecs, and (despite the name) gulp-agnostic.**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://github.com/localnerve/gulp-images/blob/main/docs/images/gulp-images.webp?raw=true">
  <source media="(prefers-color-scheme: light)" srcset="https://github.com/localnerve/gulp-images/blob/main/docs/images/gulp-images-light.webp?raw=true">
  <img alt="@localnerve/gulp-images package" src="https://github.com/localnerve/gulp-images/blob/main/docs/images/gulp-images.webp?raw=true">
</picture>

`@localnerve/gulp-images` exports **object-mode `Transform` streams that operate on Vinyl-like file objects**. Gulp is one way to drive them, not a requirement — the same transforms run under [`node-build-stream`](https://www.npmjs.com/package/node-build-stream), your own task runner, or plain `node:stream` + [`vinyl`](https://www.npmjs.com/package/vinyl).

- 🧬 **WASM-based** — all raster codecs are [jSquash](https://github.com/jamsinclair/jSquash) WASM builds (mozjpeg, oxipng, libavif, libjxl, libwebp). No host packages, no native toolchain, no container prerequisites: `npm install` is the entire setup → very small builder image footprint.
- 🖼️ **Latest codecs** — optimize *and* transcode **WebP, AVIF, and JXL**, first-class. Sets this apart from most image pipeline libraries.
- 📐 **Responsive resizing built in** — create multiple image sizes from one image stream with a simple config. Resizing is WASM too, so nothing in the install is native.
- 💬 **Typed** — TypeScript declarations for every export are generated from JSDoc and published; shared types (`Settings`, `OutputMetadata`, `VinylFile`) import from `@localnerve/gulp-images/utils`.
- 🤖 **Agent-friendly** — [llms.txt](./llms.txt), [AGENTS.md](./AGENTS.md), and full [docs/](./docs/) ship with the package, so agents can find everything right in `node_modules`.

## Installation

```bash
npm install @localnerve/gulp-images        # Node >= 22.24, zero system dependencies
npm install node-build-stream              # optional: zero-dep gulp-compatible runner (Node >= 24)
```

## Quick start

```js
// build.mjs — with node-build-stream; the same transforms work unchanged in gulp or raw streams
import { task, series, src, dest } from 'node-build-stream';
import { optimize, responsive, transform } from '@localnerve/gulp-images';

const settings = {
  prod: true,            // optimizers are no-ops unless this is true
  webpOptions:      { quality: 80 },
  avifOptions:      { quality: 80, speed: 6 },
  jxlOptions:       { quality: 80 },
  mozjpegOptions:   { quality: 80 },
  oxipngOptions:    { level: 2 },
  svgoOptions:      {},
  responsiveConfig: {}   // empty = skip responsive generation (intentional pass-through)
};

const output = {}; // optional — images record their own metadata here

task('images', () =>
  src('src/images/**')
    .pipe(responsive.responsive(settings, output)) // size variants
    .pipe(optimize.jpeg(settings))                 // mozjpeg (svg/png/webp/avif/jxl siblings exist)
    .pipe(transform.toWebp(settings, output))      // transcode raster → .webp (toAvif/toJxl too)
    .pipe(dest('dist/images'))
);

export default series('images');
```

The `*Options` keys go to the encoders. [Codec options](./docs/codec-options.md) lists them all.

The `output` object ends up shaped like `output[key][width] = { basename, mimeType }` — use it to generate `<picture>`/`srcset` markup or CSS straight from the images. See [docs/responsive.md](./docs/responsive.md).

## The three groups

| Group | Import path | What it does |
|-------|-------------|--------------|
| **optimize** | `@localnerve/gulp-images/optimize` | In-place re-encode: `svg` (svgtidy), `jpeg` (mozjpeg), `png` (oxipng), `webp`, `avif`, `jxl`. No-op unless `settings.prod === true`. |
| **responsive** | `@localnerve/gulp-images/responsive` | `responsive(settings, output?)` — config-driven size variants (`@jsquash/resize`). |
| **transform** | `@localnerve/gulp-images/transform` | `toWebp` / `toAvif` / `toJxl` — decode any supported raster, re-encode to the target format. |

## Documentation

- [docs/getting-started.md](./docs/getting-started.md) — install, full pipelines for node-build-stream / gulp / vanilla streams
- [docs/api.md](./docs/api.md) — complete export surface: signatures, settings keys, behavior notes
- [docs/codec-options.md](./docs/codec-options.md) — every encoder option for JPEG, PNG, WebP, AVIF, JXL and SVG, with defaults, ranges and links to the [jSquash](https://github.com/jamsinclair/jSquash) source
- [docs/responsive.md](./docs/responsive.md) — responsive config + metadata output
- [examples/](./examples/) — runnable builds per runner style (each standalone with its own `package.json`)
- [llms.txt](./llms.txt) — compact API summary for AI agents
- [AGENTS.md](./AGENTS.md) — conventions for contributors and coding agents

## Development

```bash
npm install
npm run check          # lint + typecheck + test (node:test)
npm run typecheck      # strict JSDoc typecheck of src/ (tsc@7 / tsgo, no emit)
npm run build:types    # regenerate the published types/ declarations
```

## License

[AGPL-3.0-or-later](./LICENSE.md) — Copyright (c) 2025 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
