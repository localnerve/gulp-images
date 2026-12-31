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

/**
 * @localnerve/gulp-responsive is untyped ESM; model the surface this library uses.
 */
declare module '@localnerve/gulp-responsive' {
  import type { Transform } from 'node:stream';

  /** A Vinyl-like file object (subset of the vinyl API used by gulp-responsive callbacks). */
  interface ResponsiveFile {
    basename: string;
    extname: string;
    relative: string;
    path: string;
    contents: Buffer | null;
  }

  /** A single responsive config unit entry: target width + optional format. */
  interface ResponsiveUnitConfig {
    width: number;
    [key: string]: unknown;
  }

  /** Options accepted by the gulp-responsive transform (subset). */
  interface GulpResponsiveOptions {
    errorOnUnusedConfig?: boolean;
    errorOnUnusedImage?: boolean;
    passThroughUnused?: boolean;
    postprocess?: (originalFile: ResponsiveFile, config: ResponsiveUnitConfig, newFile: ResponsiveFile) => void;
    [key: string]: unknown;
  }

  /**
   * Create a gulp-compatible Transform that generates responsive image variants.
   * Config is keyed by original filename (or pattern) to an array of unit configs.
   * @param config Responsive config keyed by original filename.
   * @param options Options forwarded to the transform.
   */
  export default function gulpResponsive(
    config: Record<string, ResponsiveUnitConfig[]>,
    options?: GulpResponsiveOptions
  ): Transform;
}
