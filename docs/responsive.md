# Responsive images

`responsive.responsive(settings, output?)` generates resized variants of each image in a stream. It runs entirely on [jSquash](https://github.com/jamsinclair/jSquash) WASM, using `@jsquash/resize` and the same codecs as the rest of the library.

## Usage

```js
import { responsive } from '@localnerve/gulp-images';

const settings = {
  responsiveConfig: {
    // filename or glob, matched against the path relative to the stream's base
    'hero-*.jpg': [
      { width: 400, rename: { suffix: '-400' } },
      { width: 800, rename: { suffix: '-800' }, quality: 70 }
    ],
    '**/avatar.png': { width: 96, height: 96, format: ['webp', 'avif'] }
  }
};

const output = {}; // optional metadata sink

src('src/images/**')
  .pipe(responsive.responsive(settings, output))
  .pipe(dest('dist/images'));
```

- Each key takes one variant or a list. A flat list works too: `[{ name: 'hero-*.jpg', width: 400 }]`.
- A matched image is replaced by its variants. Files that match nothing pass through unchanged.
- **Empty `responsiveConfig` (`{}`)** makes the transform a no-op pass-through, not an error. This lets one shared pipeline turn responsive generation on or off per environment.

## Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `width`, `height` | `number \| string` | | Pixels, or a percentage such as `'50%'`. Set one to keep the aspect ratio. Set both to fill that size and crop the overflow from the center. |
| `format` | `string \| string[]` | from the filename | `jpeg`, `png`, `webp`, `avif` or `jxl`. A list writes one file for each. |
| `quality` | `number` | `80` | 0 to 100. PNG is always lossless and ignores it. |
| `progressive` | `boolean` | `true` | Progressive JPEG. |
| `rename` | `string \| object \| function` | | A new path, or `{ dirname, prefix, basename, suffix, extname }`, or a function that receives the path parts and returns either. A new extension also sets the format. |
| `withoutEnlargement` | `boolean` | `true` | Raise an error if a variant is larger than the source. |
| `skipOnEnlargement` | `boolean` | `false` | Skip that variant instead of raising an error. |
| `kernel` | `string` | `'lanczos3'` | `lanczos3`, `mitchell`, `cubic` or `linear`. |

Any other option throws a `TypeError` when you create the transform, so a typo or an option from 1.x doesn't get ignored.

- **Input formats:** `.jpg`, `.jpeg`, `.png`, `.webp`, `.avif` and `.jxl`. Matching any other file is a stream error.
- **Rotation:** photos are turned upright first, so `width` always means the width people see.
- **Metadata:** EXIF data and color profiles are not kept.
- **Transparency:** JPEG has none, so transparent areas are blended onto black.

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

The `transform` group (`toWebp`, `toAvif`, `toJxl`) uses the same `<key1>-<key2>-<width>.<ext>` filename convention. If you pass the **same** `output` object to both, a converted variant updates its existing entry in place:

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
