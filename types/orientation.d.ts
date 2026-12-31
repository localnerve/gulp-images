/**
 * @localnerve/gulp-images — image orientation.
 *
 * jSquash decoders return pixels as stored and ignore the rotation recorded in
 * the file. Encoders don't write it back, so without this a phone photo comes
 * out sideways. JXL needs nothing here: libjxl applies orientation itself.
 *
 * Orientations use the EXIF numbering, 1 (upright) to 8.
 *
 * Copyright (c) 2026 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
/**
 * @param {Buffer|ArrayBuffer} buffer - Encoded JPEG bytes
 * @returns {number} Orientation, 1 to 8
 */
export declare function jpegOrientation(buffer: Buffer | ArrayBuffer): number;
/**
 * @param {Buffer|ArrayBuffer} buffer - Encoded PNG bytes
 * @returns {number} Orientation, 1 to 8
 */
export declare function pngOrientation(buffer: Buffer | ArrayBuffer): number;
/**
 * @param {Buffer|ArrayBuffer} buffer - Encoded WebP bytes
 * @returns {number} Orientation, 1 to 8
 */
export declare function webpOrientation(buffer: Buffer | ArrayBuffer): number;
/**
 * AVIF records rotation in `irot` and `imir` boxes. Its EXIF tag is ignored, as
 * the format requires.
 * @param {Buffer|ArrayBuffer} buffer - Encoded AVIF bytes
 * @returns {number} Orientation, 1 to 8
 */
export declare function avifOrientation(buffer: Buffer | ArrayBuffer): number;
/**
 * Turn an image upright.
 * @param {import('./utils.js').Image} image - Decoded 8-bit image, as stored
 * @param {number} orientation - Orientation, 1 to 8
 * @returns {import('./utils.js').Image} The upright image, or the same one if it already is
 */
export declare function applyOrientation(image: import('./utils.js').Image, orientation: number): import('./utils.js').Image;
