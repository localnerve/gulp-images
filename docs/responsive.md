# Responsive images

`responsive.responsive(settings, output?)` wraps [`@localnerve/gulp-responsive`](https://github.com/localnerve/gulp-responsive) — a config-based image resizer that is itself **gulp-agnostic** (it consumes Vinyl-like object streams and emits resized variants). It's the convenient way to produce multiple image sizes from one image stream input.

## Usage

```js
import { initWasmModules, responsive } from '@localnerve/gulp-images';

await initWasmModules();

const settings = {
  responsiveConfig: {
    // full config reference: https://github.com/localnerve/gulp-responsive/blob/public-package/README.md#config
    // ...units, keys, widths, formats...
  }
};

const output = {}; // optional metadata sink

src('src/images/**')
  .pipe(responsive.responsive(settings, output))
  .pipe(dest('dist/images'));
```

- `settings.responsiveConfig` is forwarded directly to gulp-responsive. See its [configuration docs](https://github.com/localnerve/gulp-responsive/blob/public-package/README.md#configuration-unit) for units, keys, widths, and formats.
- **Empty `responsiveConfig` (`{}`)** → the transform is an intentional no-op pass-through, not an error. This lets one shared pipeline enable/disable responsive generation per environment.
- Files matching no config entry pass through unchanged (`passThroughUnused: true`).

## Output metadata

When you pass an `output` object, every generated variant is recorded as:

```js
output[key][width] = { basename, mimeType }
```

| Field | Meaning | Example |
|-------|---------|---------|
| `key` | Original filename without extension (its relative path) | `'images/hero-main'` |
| `width` | The configured target width (number) | `800` |
| `basename` | Emitted variant filename | `'hero-main-800.webp'` |
| `mimeType` | MIME type of the variant | `'image/webp'` |

```js
// example after running a pipeline over images/hero-main.jpg:
output = {
  'images/hero-main': {
    400: { basename: 'hero-main-400.webp', mimeType: 'image/webp' },
    800: { basename: 'hero-main-800.webp', mimeType: 'image/webp' }
  }
};
```

## Combining with transforms

The `transform` group (`toWebp`, `toAvif`, `toJxl`) uses the same `<key1>-<key2>-<width>.<ext>` filename convention that gulp-responsive emits. If you pass the **same** `output` object to both, a converted variant updates its existing entry in place:

```js
const output = {};

src('src/images/**')
  .pipe(responsive.responsive(settings, output)) // writes entries
  .pipe(transform.toWebp(settings, output))      // rewrites basename/mimeType for .webp files
  .pipe(dest('dist/images'));

// afterwards you have one metadata object describing every image on disk —
// use it to generate <picture>/<srcset> markup or CSS.
```

This is the "images drive their own CSS" pattern: no manual manifest, no globbing after the build.
