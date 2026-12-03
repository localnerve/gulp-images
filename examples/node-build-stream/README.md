# Example: node-build-stream (recommended)

A complete, runnable image build driven by [`node-build-stream`](https://www.npmjs.com/package/node-build-stream) — the zero-dependency gulp-compatible runner (Node ≥ 24). This is the setup we recommend for `@localnerve/gulp-images`.

## Run it

```bash
npm install
npm run build        # = npx nbs — runs the default series('images') task
```

Output lands in `dist/images/` (responsive variants + WebP transcodes of every raster), and the collected `output[key][width]` metadata is printed at the end.

## What it does

`build.mjs` mirrors the [quick start](../../README.md#quick-start):

1. `await initWasmModules()` — loads the jSquash WASM codecs (required once).
2. One shared `settings` object: `prod: true` enables the optimizers, plus per-codec options and a `responsiveConfig` that generates 400/200px variants of the JPEG hero and a 300px variant of the PNG hero.
3. A single pipeline: `src('*', { cwd: IMAGES_DIR })` → `responsive.responsive(settings, output)` → all six optimizers (each no-ops for non-matching extensions) → `transform.toWebp(settings, output)` → `dest('dist/images')`.

## Notes

- `IMAGES_DIR` points at the repo's test fixtures (`test/fixtures/img/`) so this example ships without extra binary files. Point it at your own image directory in real use (e.g. `src('src/images/**')`).
- The build file uses plain `.pipe()` chains — nbs `src()` returns standard Node streams. For multi-source fan-in use `merge()` (see the [nbs streams docs](https://github.com/localnerve/node-build-stream)).
