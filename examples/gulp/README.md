# Example: classic gulp

The same `@localnerve/gulp-images` transforms driven by [gulp 5](https://github.com/gulpjs/gulp) — still fully supported, since many existing projects run on it. We recommend [`node-build-stream`](../node-build-stream/) for new builds (zero dependencies, Node ≥ 24), but everything works interchangeably: the library only ever sees Vinyl-like objects flowing through an object-mode stream.

## Run it

```bash
npm install
npm run build        # = npx gulp — runs the default series('images') task
```

Output lands in `dist/images/`: responsive variants of the hero JPEG plus WebP transcodes of every raster.

## What it does

`gulpfile.mjs` is the minimum viable pipeline:

1. `await initWasmModules()` at the top level (required once before any pipeline).
2. One shared `settings` object: `prod: true`, mozjpeg/webp options, and a `responsiveConfig` for 400/200px hero variants.
3. `gulp.src('*', { cwd: IMAGES_DIR, encoding: false })` → `responsive.responsive(settings, output)` → `optimize.jpeg(settings)` → `transform.toWebp(settings, output)` → `gulp.dest('dist/images')`.

## Notes

- `IMAGES_DIR` points at the repo's test fixtures (`test/fixtures/img/`) so this example ships without extra binary files. Point it at your own image directory in real use (e.g. `gulp.src('src/images/**', { encoding: false })`).
- `{ encoding: false }` is required on `gulp.src` — gulp defaults to utf8 string contents, and these transforms only process `Buffer` content.
- Gulp is an **optional** peer dependency of `@localnerve/gulp-images` — it only matters here because this example drives the streams with it.
