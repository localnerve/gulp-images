# AGENTS.md — @localnerve/gulp-images

Guidance for AI agents (and humans) contributing to this repository. If a statement here conflicts with the code, trust the code and flag the doc.

## What this library is

`@localnerve/gulp-images` is **gulp-agnostic**: it exports object-mode `Transform` streams that operate on **Vinyl-like file objects**. Gulp is an *optional* peer dependency used only in dev/test tooling; the published code never imports gulp. Document and demo it primarily as a stream library driven by [`node-build-stream`](https://www.npmjs.com/package/node-build-stream) or vanilla `node:stream` + `vinyl`.

Key facts to preserve in any docs/examples you write:

- **WASM-based**: all raster codecs are jSquash WASM modules (`@jsquash/*`). No native binaries, no host/container prerequisites — clean installs and small builder images.
- **Modern codecs**: webp, avif, and jxl first-class (optimize *and* transcode). This is the differentiator vs most image pipeline libraries; keep it prominent.
- **Responsive resizing** is `responsive.responsive(settings, output)`, built on `@jsquash/resize`. sharp is a dev dependency only (fixtures, and as the reference in tests). Never import it from `src/`; a test fails if a production dependency is native.

## Repository layout

```
src/
  index.js            # top-level: re-exports optimize/responsive/transform
  utils.js            # shared: jSquash codec wrappers, checkSkip/log/handleError/passThrough
  optimize/           # svg (svgtidy), jpeg (mozjpeg), png (oxipng), webp, avif, jxl — in-place re-encode
  responsive/         # index.js: resize + output[key][width] metadata; config.js: option rules
  orientation.js      # reads EXIF/AVIF rotation; utils.js decoders apply it
  transform/          # toWebp / toAvif / toJxl — decode any raster, re-encode to target format
test/                 # node:test suites + helpers.js (vinylFile/pipeFile) + fixtures/img/*
examples/             # runnable build examples (node-build-stream, gulp, vanilla)
docs/                 # getting-started.md, api.md, responsive.md, codec-options.md — the full docs
scripts/typecheck.mjs # per-file tsgo typecheck helper (tsc@7 can't mix -p with file args)
types/                # GENERATED .d.ts (committed; regenerate with npm run build:types)
tsconfig.json         # emit config: allowJs+checkJs+strict → types/
tsconfig.check.json   # same but noEmit (used by `npm run typecheck`)
llms.txt              # compact agent-facing API summary at the package root
```

Package exports (`package.json` `exports`): `.`, `./optimize`, `./responsive`, `./transform`, `./utils` — each with a `types` condition pointing into `types/`. Published files: `src/`, `types/`, `docs/`, `examples/`, `AGENTS.md`, `llms.txt` (see `files` in `package.json`) — the docs ship into consumers' `node_modules` so agents working on *other* projects can find them.

## Conventions (match existing code)

- **ESM only**, Node ≥ 22.24. No TypeScript, no build step — source ships as-is.
- Every public function returns a `new Transform({ objectMode: true, transform: async (file, encoding, next) => { ... } })`. Always call `next(null, file)` on success and `handleError(owner, file, next, error)` on failure; never throw out of the transform callback.
- **Skip logic**: use `checkSkip(file, exts)` from `utils.js` (wrong extension, empty contents, stream, or null → pass through untouched). Keep it as the first statement in a transform.
- **Buffer-only processing**: transforms only act when `file.isBuffer()`. Do not add stream-content handling without changing `checkSkip` semantics deliberately.
- Optimizers are **no-op pass-throughs unless `settings.prod === true`** (return `passThrough()`). Preserve this contract.
- Use the shared helpers — `log(owner, file, message)`, `handleError(...)`, `passThrough()` — instead of reimplementing console/error code.
- jSquash codec functions are re-exported from `utils.js`; import them from there, not directly from `@jsquash/*` (keeps the typed WASM boundary in one place).
- Metadata convention: `output[key][width] = { basename, mimeType }`, where `key`/`width` derive from the filename pattern `<key1>-<key2>-<width>.<ext>`. `responsive` writes it; `transform/*` updates existing entries in place.
- JSDoc on every exported function (name, params, returns), copyright header on each file (AGPL-3.0-or-later, LocalNerve LLC).
- **JSDoc types are load-bearing**: `npm run typecheck` runs tsc@7 (tsgo) with `strict` + `checkJs`, and `npm run build:types` emits the published `.d.ts` from these annotations. Use the shared typedefs from `utils.js` — `Settings`, `OutputMetadata`, `VinylFile`, `Image`, `EncoderOptions`, `ImageVariant`. Re-run `build:types` after any JSDoc signature change so committed `types/` stays in sync (it's committed, like node-build-stream does).
- **Never leak DOM globals or ambient shims into public signatures**: the generated `types/` must reference only node built-ins and this package's own typedefs. jSquash codecs' browser-oriented types are papered over by the thin wrappers in `utils.js` (cast at the wasm boundary) and `src/types.d.ts` (ambient shim — it is NOT emitted, so nothing from it can leak).
- `src/types.d.ts` holds ambient declarations only (shims for untyped deps, currently `vinyl`). Keep it non-module (no top-level imports) and remember per-file typechecks must include it explicitly (the helper does).
- Style: 2-space indent, single quotes, semicolons, spaces inside block braces (`{ x }`). `eslint.config.js` is authoritative — run `npm run lint` to settle any doubt.

## Commands

```bash
npm install                      # installs deps incl. gulp+vinyl (dev only)
npm run lint                     # eslint src/ test/
npm run typecheck                # strict JSDoc typecheck of src/ (tsc@7/tsgo, no emit)
npm run build:types              # regenerate committed types/ declarations
npm run test                     # node --test with coverage, test/*.test.js
npm run check                    # lint + typecheck + test — run this before declaring work done
npm run test:fixture:generate    # regenerate binary fixtures in test/fixtures/img/
node scripts/typecheck.mjs src/x.js   # typecheck a single file (tsgo can't mix -p with files)
```

## Testing notes

- Framework is `node:test` (`node --test`). Test files are `test/<group>.<topic>.test.js`.
- Codecs load their own WASM on first use; tests need no setup for it.
- Build test inputs with `vinylFile(name)` from `test/helpers.js` (reads `test/fixtures/img/`) and run one file through a transform with `pipeFile(transform, file)`.
- Fixtures are committed binary files; don't edit them by hand — regenerate with the fixture script if missing/corrupt.
- Tests assert on `file.contents` / `file.extname` / metadata objects, not on console output.

## Gotchas

- There is no WASM init step. `initWasmModules()` was removed in 2.0; don't reintroduce path-based `.wasm` loading.
- `settings.threads` turns on threaded avif/jxl/png encoding. The count is process-wide: jSquash can't resize a running pool, and a rejected `init()` drops the running codec, so `utils.js` checks for conflicts first. Keep each threaded test configuration in its own test file (`node --test` runs each file in its own process).
- The `output` metadata update in `transform/*` only fires for files matching the `<key1>-<key2>-<width>` naming convention — plain filenames are converted but produce no metadata.
- `responsive` requires a non-empty `settings.responsiveConfig`; an empty object is an intentional pass-through, not an error.
- Changing a JSDoc signature without running `npm run build:types` leaves committed `types/` stale — the published package would then ship wrong declarations. `check` typechecks but does not regenerate; run `build:types` in the same change.
- `optimize/svg.js` keeps `<title>` and `<script>`, which svgtidy removes by default, and sets `strict`. svgtidy is young and pinned to an exact version: run `test/optimize.svg.render.test.js` before raising it.
- `decode*` in `utils.js` always return upright pixels. Keep that in the decoders, so every pipeline gets it.

## Docs & examples policy

- The README is a **short summary** (~80 lines): it leads with gulp-agnostic streams, WASM/clean install, webp+avif+jxl support, and responsive resizing in that order, then links out. Do not grow it back into a full reference — put detail in `docs/`.
- Doc roles: `docs/getting-started.md` (setup + pipelines), `docs/api.md` (single-load API reference), `docs/responsive.md` (config + metadata), `docs/codec-options.md` (every encoder option; a test compares its names and defaults with the installed `@jsquash` packages, so update it when they change). Keep them consistent with the code; when an API changes, update all three **and** `llms.txt` in the same change.
- `llms.txt` is the first thing coding agents see when they discover this package inside another project's `node_modules/@localnerve/gulp-images/`. Keep it self-contained (one-glance API + gotchas + doc links) and current with `docs/api.md`.
- Examples in `examples/` must be runnable as written from their own directory (`npm install && npm run build`; own `package.json`, deps via `"file:../.."`) and prefer `node-build-stream` over gulp. Gulp examples stay available but secondary. They read `test/fixtures/img/` as sample images by reference — don't commit new binaries for them. Note: nbs `src()` drops glob hits outside its `cwd` (use `{ cwd }` + a plain pattern), and node:fs globs don't descend into symlinked directories.
