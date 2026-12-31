import { Transform } from 'node:stream';
/**
 * Gulp Transform that generates responsive image variants (via @jsquash/resize).
 *
 * When `settings.responsiveConfig` is non-empty the transform produces resized/reformatted
 * derivatives and—if `output` is provided—records each variant's metadata into that object
 * (keyed by original filename without extension, then by target width):
 *
 *   output[name][width] = { basename, mimeType }
 *
 * When `settings.responsiveConfig` is empty the transform is a no-op pass-through.
 *
 * @param {import('../utils.js').Settings} settings - Build settings
 * @param {import('../utils.js').OutputMetadata} [output] - Optional object to receive image metadata.
 *   Treated the same as `data.images` in the original implementation.
 * @returns {Transform} A Node.js Transform stream in object mode
 * @throws {TypeError} If `settings.responsiveConfig` has options this library doesn't support
 */
export declare function responsive(settings: import('../utils.js').Settings, output?: import('../utils.js').OutputMetadata): Transform;
