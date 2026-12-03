# API reference

Complete export surface of `@localnerve/gulp-images`. Every function returns an **object-mode `Transform` stream** that consumes and emits Vinyl-like file objects.

## Entry points

| Import path | Exports |
|-------------|---------|
| `@localnerve/gulp-images` | `{ optimize, responsive, transform, initWasmModules }` |
| `@localnerve/gulp-images/optimize` | `{ svg, jpeg, png, webp, avif, jxl }` |
| `@localnerve/gulp-images/responsive` | `{ responsive }` |
| `@localnerve/gulp-images/transform` | `{ toWebp, toAvif, toJxl }` |
| `@localnerve/gulp-images/utils` | Shared types + codec helpers (see [TypeScript types](#typescript-types)) |

## TypeScript types

Declarations for every export are generated from JSDoc by tsc@7 and published in the package's `types/` directory. Each subpath has a `types` condition in `exports`, so TypeScript picks them up automatically.

Shared named types (import from the `./utils` subpath):

```ts
import type {
  Settings,          // build settings object (prod, *Options keys, responsiveConfig)
  OutputMetadata,    // Record<originalName, Record<width, ImageVariant>>
  VinylFile,         // structural Vinyl-like file object consumed/emitted by transforms
  Image,             // decoded/encoded image data shape
  ImageVariant,      // { basename, mimeType }
  EncoderOptions     // open codec options object
} from '@localnerve/gulp-images/utils';
```

The public surface references only Node built-ins and these typedefs — no DOM globals leak, so it works under Node-only `lib` settings.

## `initWasmModules(wasmBasePath?)`

Compiles and registers all jSquash WASM codecs. **Must be awaited once before any `optimize`/`transform` call** — skipping it throws at codec call time, not import time.

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `wasmBasePath` | `string` | auto | Absolute path to the directory containing the `node_modules` where `@jsquash/*` are installed. When omitted, uses `process.cwd()`; if that has no `@jsquash` packages (symlinked/monorepo installs), walks up from the package's own location. |

Detects SIMD support via `wasm-feature-detect` and selects the faster SIMD webp encoder when available. JXL encoding is single-threaded only (upstream jSquash limitation).

## `optimize` group

In-place re-encoding with the appropriate codec. Each optimizer:

- is a **no-op pass-through unless `settings.prod === true`**;
- skips files whose extension it doesn't handle, plus empty contents, streams, and null files;
- mutates `file.contents` in place (same file object passes through);
- logs per-file results via the shared colorized logger.

| Export | Handles | Codec | Settings key for codec options |
|--------|---------|-------|--------------------------------|
| `svg(settings)` | `.svg` | [svgo](https://github.com/svg/svgo) | `svgoOptions` — [svgo plugins](https://svgo.dev/docs/plugins/) |
| `jpeg(settings)` | `.jpg`, `.jpeg` | mozjpeg ([@jsquash/jpeg](https://github.com/jamsinclair/jSquash)) | `mozjpegOptions` — [reference](https://github.com/jamsinclair/jSquash/blob/main/packages/jpeg/meta.ts) |
| `png(settings)` | `.png` | oxipng ([@jsquash/oxipng](https://github.com/jamsinclair/jSquash)) | `oxipngOptions` — [reference](https://github.com/jamsinclair/jSquash/blob/main/packages/oxipng/meta.ts) |
| `webp(settings)` | `.webp` | libwebp ([@jsquash/webp](https://github.com/jamsinclair/jSquash)) | `webpOptions` — [reference](https://github.com/jamsinclair/jSquash/blob/main/packages/webp/meta.ts) |
| `avif(settings)` | `.avif` | libavif ([@jsquash/avif](https://github.com/jamsinclair/jSquash)) | `avifOptions` — [reference](https://github.com/jamsinclair/jSquash/blob/main/packages/avif/meta.ts) |
| `jxl(settings)` | `.jxl` | libjxl ([@jsquash/jxl](https://github.com/jamsinclair/jSquash)) | `jxlOptions` — [reference](https://github.com/jamsinclair/jSquash/blob/main/packages/jxl/meta.ts) |

All also read `settings.prod` (`boolean`) — the activation switch.

## `responsive.responsive(settings, output?)`

Re-exports the transform from [`@localnerve/gulp-responsive`](https://github.com/localnerve/gulp-responsive) (also gulp-agnostic). Generates resized variants of each input image according to config; files matching no config entry pass through unchanged.

| Param | Type | Description |
|-------|------|-------------|
| `settings.responsiveConfig` | `object` | Forwarded directly to gulp-responsive. **An empty object makes this a no-op pass-through** (intentional, not an error). Reference: [gulp-responsive config](https://github.com/localnerve/gulp-responsive/blob/public-package/README.md#config). |
| `output` | `object?` | Optional metadata sink — see below. |

### Metadata output shape

For each generated variant:

```js
output[key][width] = { basename, mimeType }
// key    = original filename without extension (relative path)
// width  = the configured target width (number)
// basename  e.g. 'hero-main-800.webp'
// mimeType  e.g. 'image/webp'
```

Full details in [responsive.md](./responsive.md).

## `transform` group

Decodes the input raster and re-encodes it as the target format, replacing the file extension on `file.path`/`file.basename`. Non-matching files pass through untouched.

| Export | Accepts | Produces | Settings key for encoder options |
|--------|---------|----------|----------------------------------|
| `toWebp(settings, output?)` | `.avif`, `.jpg`, `.jpeg`, `.jxl`, `.png` | `.webp` | `webpOptions` — [reference](https://github.com/jamsinclair/jSquash/blob/main/packages/webp/meta.ts) |
| `toAvif(settings, output?)` | `.jpg`, `.jpeg`, `.png`, `.webp`, `.jxl` | `.avif` | `avifOptions` — [reference](https://github.com/jamsinclair/jSquash/blob/main/packages/avif/meta.ts) |
| `toJxl(settings, output?)` | `.avif`, `.jpg`, `.jpeg`, `.png`, `.webp` | `.jxl` | `jxlOptions` — [reference](https://github.com/jamsinclair/jSquash/blob/main/packages/jxl/meta.ts) |

### Metadata integration with `responsive`

If the input filename follows the gulp-responsive convention `<key1>-<key2>-<width>.<ext>` **and** `output` was provided, transforms update the entry that `responsive` wrote (in place):

```js
output[key][width].basename = 'file.webp';
output[key][width].mimeType = 'image/webp';
```

Plain filenames are still converted — they just produce no metadata. This is how you build one metadata object across a whole pipeline for CSS/`<picture>` generation.

## Behavior notes

- **Buffer-only**: transforms act only when `file.isBuffer()`. Stream contents pass through unprocessed (see `checkSkip` in [src/utils.js](../src/utils.js)).
- **Errors** are emitted on the stream as `PluginError` instances (`.name === 'PluginError'`, `.plugin` = the failing function, message includes the file path) — they do not throw out of the transform callback.
- Optimizers and transforms log per-file action lines to the console (`[HH:MM:SS] plugin: File <relpath> - message`).
