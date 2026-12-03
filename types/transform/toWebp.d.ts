import { Transform } from 'node:stream';
/**
 * Gulp Transform that converts raster images to WebP.
 *
 * Converted files have their extension replaced with `.webp`.  When the
 * filename follows the `<key>-<sub>-<width>` naming convention used by
 * gulp-responsive output AND `output` is provided, the transform also
 * updates `output[key][width]` with the new basename and mimeType—mirroring
 * the `data.images` updates in the original implementation.
 *
 * webp encoder options reference:
 * https://github.com/jamsinclair/jSquash/blob/main/packages/webp/meta.ts
 *
 * @param {import('../utils.js').Settings} settings - Build settings
 * @param {import('../utils.js').OutputMetadata} [output] - Optional object to receive updated image metadata
 *   (same shape written by `responsive`): output[key][width] = { basename, mimeType }
 * @returns {Transform} A Node.js Transform stream in object mode
 */
export declare function toWebp(settings: import('../utils.js').Settings, output?: import('../utils.js').OutputMetadata): Transform;
