/**
 * @localnerve/gulp-images — ambient type shims for typechecking only.
 *
 * Copyright (c) 2025 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 *
 * The @jsquash/* packages ship .d.ts files written for the browser: they use DOM
 * types such as ImageData, so `dom` is in tsconfig `lib` alongside a Node-only
 * `types: ["node"]` setup. This file models the untyped dependencies.
 */

/** vinyl is untyped; model the surface this library uses. */
declare module 'vinyl' {
  export default class Vinyl {
    constructor(options: { cwd?: string; base?: string; path: string; contents: Buffer });
    path: string;
    basename: string;
    extname: string;
    readonly relative: string;
    contents: Buffer;
  }
}
