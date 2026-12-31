# Examples

Runnable image builds for [`@localnerve/gulp-images`](../README.md), one per driving style. Each directory is standalone with its own `package.json`:

| Example | Runner | Node | Run |
|---------|--------|------|-----|
| [node-build-stream/](./node-build-stream/) | [`node-build-stream`](https://www.npmjs.com/package/node-build-stream) (recommended, zero deps) | ≥ 24 | `npm install && npm run build` |
| [gulp/](./gulp/) | [gulp 5](https://github.com/gulpjs/gulp) (classic, still supported) | ≥ 22.24 | `npm install && npm run build` |
| [vanilla/](./vanilla/) | plain `node:stream` + [vinyl](https://www.npmjs.com/package/vinyl) — no runner | ≥ 22.24 | `npm install && npm run build` |

All three read the repo's test fixtures (`test/fixtures/img/`) as sample images so they ship without extra binaries; point each at your own image directory in real use.

## A note on the local dependency

These examples depend on the package via `"@localnerve/gulp-images": "file:../.."`, so they run against the **local checkout** (no publish needed). In a real project install `@localnerve/gulp-images` from npm instead.
