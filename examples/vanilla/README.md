# Example: vanilla node:stream + vinyl (no runner)

The most direct proof that `@localnerve/gulp-images` is **gulp-agnostic**: no gulp, no task runner — just plain [`node:stream`](https://nodejs.org/api/stream.html) and [`vinyl`](https://www.npmjs.com/package/vinyl). If you can produce Vinyl-like objects and pipe an object-mode stream, you can use this library.

## Run it

```bash
npm install
npm run build        # = node build.mjs (Node >= 20)
```

Output lands in `dist/images/`, and the collected `output[key][width]` metadata is printed at the end.

## What it does

1. `await initWasmModules()` — loads the jSquash WASM codecs (required once).
2. Reads every file in `INPUT_DIR` (the repo's test fixtures by default) and wraps each in a `new Vinyl({ cwd, base, path, contents })`.
3. Feeds them into the pipeline with `Readable.from(files)`:
   `responsive.responsive(settings, output)` → `optimize.jpeg(settings)` → `transform.toWebp(settings, output)`.
4. Writes outputs with a ~10-line object-mode `Transform` that stands in for any runner's `dest()`.

## When you'd use this

- A custom build script or Node CLI that already reads files itself.
- Server-side on-demand image processing (pipe a request's bytes into a Vinyl, transform, read the buffer back).
- Any environment where adding gulp/node-build-stream is overkill.

## Notes

- `INPUT_DIR` points at the repo's test fixtures (`test/fixtures/img/`) so this example ships without extra binary files. Point it at your own image directory in real use.
- For a runner-less pipeline you still get full power: all six optimizers, responsive variants, and every `transform/*` transcode work identically — they only ever see Vinyl-like objects.
