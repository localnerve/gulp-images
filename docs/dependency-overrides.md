# Recommended dependency overrides

`npm audit` reports advisories in packages that [svgo](https://github.com/svg/svgo) 4.1.0 brings in. `@localnerve/gulp-images` uses svgo for `optimize.svg`. Until svgo updates its own dependencies, add this override to **your project's root `package.json`**.

npm only applies overrides from the root project, so this package can't set them for you.

## npm

```json
{
  "overrides": {
    "svgo": {
      "css-select": "^7.0.0",
      "css-what": "^8.1.0"
    }
  }
}
```

Then run `npm install` and `npm audit`.

## pnpm

In `pnpm-workspace.yaml`:

```yaml
overrides:
  svgo>css-select: ^7.0.0
  svgo>css-what: ^8.1.0
```

## Yarn

The two Yarn generations need different patterns, and each ignores the other's without failing.

Yarn 2 and later:

```json
{
  "resolutions": {
    "svgo/css-select": "^7.0.0",
    "svgo/css-what": "^8.1.0"
  }
}
```

Yarn 1:

```json
{
  "resolutions": {
    "**/svgo/css-select": "^7.0.0",
    "**/svgo/css-what": "^8.1.0"
  }
}
```

After installing, run `yarn why css-select` and check that svgo gets version 7.

## Why both packages

| Package | Vulnerable | How svgo gets it | Fixed by |
|---------|------------|------------------|----------|
| `domutils` | 4.0.2 and earlier | through `css-select` 6 | `css-select` 7, which uses `domutils` 4 |
| `css-what` | before 8.1.0 | directly, and through `css-select` | the `css-what` override |

Overriding only `css-select` clears the `domutils` advisories but leaves svgo's own copy of `css-what` 7.

The overrides apply only under svgo, so other packages in your project that use an older `css-select` keep the version they expect.

## Who is affected

The advisories cover CPU or stack exhaustion from deeply nested input, and unsafe characters in serialized selectors. They matter most if you optimize SVGs you don't control, such as user uploads.

Advisories: [css-what](https://github.com/advisories?query=css-what), [domutils](https://github.com/advisories?query=domutils).

## When to remove it

Remove the override when a svgo release depends on `css-select` 7 and `css-what` 8.1 or later. Delete it, reinstall, and check that `npm audit` is still clean.
