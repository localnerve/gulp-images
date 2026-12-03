import { Transform } from 'node:stream';
/**
 * Gulp Transform that generates responsive image variants using @localnerve/gulp-responsive.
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
 */
export declare function responsive(settings: import('../utils.js').Settings, output?: import('../utils.js').OutputMetadata): Transform;
