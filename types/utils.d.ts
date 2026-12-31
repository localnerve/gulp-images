import { Transform } from 'node:stream';
export type VinylFile = {
    /**
     * - Absolute file path
     */
    path: string;
    /**
     * - Filename including extension
     */
    basename: string;
    /**
     * - Extension including the leading dot
     */
    extname: string;
    /**
     * - Path relative to `base`
     */
    relative: string;
    /**
     * - File contents
     */
    contents: Buffer | string | import('node:stream').Readable | null;
    /**
     * - Stat info if present
     */
    stat?: import('node:fs').Stats | null;
    /**
     * - True when contents is a Buffer
     */
    isBuffer: () => boolean;
    /**
     * - True when contents is a readable stream
     */
    isStream: () => boolean;
    /**
     * - True when contents is null (placeholder file)
     */
    isNull: () => boolean;
};
export type ImageVariant = {
    /**
     * - Emitted filename, e.g. `hero-main-800.webp`
     */
    basename: string;
    /**
     * - MIME type of the variant, e.g. `image/webp`
     */
    mimeType: string;
};
export type OutputMetadata = Record<string, Record<number, ImageVariant>>;
export type Image = {
    /**
     * - Pixel data
     */
    data: Uint8ClampedArray | Uint16Array;
    /**
     * - Image width in pixels
     */
    width: number;
    /**
     * - Image height in pixels
     */
    height: number;
};
export type EncoderOptions = Record<string, unknown>;
export type Settings = {
    /**
     * - Enable optimizers (default: no-op pass-through)
     */
    prod?: boolean;
    /**
     * - Threads for avif, jxl and png encoding (default: one thread). Applies to the whole process; the first value used wins.
     */
    threads?: number;
    /**
     * - Forwarded to gulp-responsive, keyed by original filename
     */
    responsiveConfig?: Record<string, Array<{
        width: number;
    } & Record<string, unknown>>>;
    /**
     * - svgo options for optimize.svg
     */
    svgoOptions?: EncoderOptions;
    /**
     * - mozjpeg options (optimize.jpeg, transform decodes)
     */
    mozjpegOptions?: EncoderOptions;
    /**
     * - oxipng options for optimize.png
     */
    oxipngOptions?: EncoderOptions;
    /**
     * - libwebp options (optimize.webp, transform.toWebp)
     */
    webpOptions?: EncoderOptions;
    /**
     * - libavif options (optimize.avif, transform.toAvif)
     */
    avifOptions?: EncoderOptions;
    /**
     * - libjxl options (optimize.jxl, transform.toJxl)
     */
    jxlOptions?: EncoderOptions;
};
/**
 * A Vinyl-like file object — the unit these transforms consume and emit.
 * Structural, so real vinyl files, node-build-stream File shims, or any
 * compatible object all satisfy it.
 *
 * @typedef {Object} VinylFile
 * @property {string} path - Absolute file path
 * @property {string} basename - Filename including extension
 * @property {string} extname - Extension including the leading dot
 * @property {string} relative - Path relative to `base`
 * @property {Buffer|string|import('node:stream').Readable|null} contents - File contents
 * @property {import('node:fs').Stats|null} [stat] - Stat info if present
 * @property {() => boolean} isBuffer - True when contents is a Buffer
 * @property {() => boolean} isStream - True when contents is a readable stream
 * @property {() => boolean} isNull - True when contents is null (placeholder file)
 */
/**
 * Image metadata for a single generated/converted variant.
 *
 * @typedef {Object} ImageVariant
 * @property {string} basename - Emitted filename, e.g. `hero-main-800.webp`
 * @property {string} mimeType - MIME type of the variant, e.g. `image/webp`
 */
/**
 * Metadata sink written by `responsive` and updated in place by `transform/*`.
 * Outer key: original filename without extension (relative path).
 * Inner key: target width (number).
 *
 * @typedef {Record<string, Record<number, ImageVariant>>} OutputMetadata
 */
/**
 * Decoded/encoded image data. Structural model of the shape jSquash codecs
 * exchange (avoids leaking DOM's `ImageData` global into the public .d.ts).
 *
 * @typedef {Object} Image
 * @property {Uint8ClampedArray|Uint16Array} data - Pixel data
 * @property {number} width - Image width in pixels
 * @property {number} height - Image height in pixels
 */
/**
 * jSquash encode options. Kept as an open object: each codec's option set is
 * defined by its upstream meta.ts (see docs/api.md for references).
 *
 * @typedef {Record<string, unknown>} EncoderOptions
 */
/**
 * Build settings accepted by every optimize/transform/responsive function.
 * Pass a single shared settings object to the whole pipeline; each function
 * reads only the keys it uses.
 *
 * @typedef {Object} Settings
 * @property {boolean} [prod] - Enable optimizers (default: no-op pass-through)
 * @property {number} [threads] - Threads for avif, jxl and png encoding (default: one thread). Applies to the whole process; the first value used wins.
 * @property {Record<string, Array<{ width: number } & Record<string, unknown>>>} [responsiveConfig] - Forwarded to gulp-responsive, keyed by original filename
 * @property {EncoderOptions} [svgoOptions] - svgo options for optimize.svg
 * @property {EncoderOptions} [mozjpegOptions] - mozjpeg options (optimize.jpeg, transform decodes)
 * @property {EncoderOptions} [oxipngOptions] - oxipng options for optimize.png
 * @property {EncoderOptions} [webpOptions] - libwebp options (optimize.webp, transform.toWebp)
 * @property {EncoderOptions} [avifOptions] - libavif options (optimize.avif, transform.toAvif)
 * @property {EncoderOptions} [jxlOptions] - libjxl options (optimize.jxl, transform.toJxl)
 */
/**
 * Decode AVIF bytes to image data.
 * @param {Buffer|ArrayBuffer} buffer - Encoded AVIF bytes
 * @returns {Promise<Image>} Decoded image (rejects if the codec returns no image data)
 */
export declare function decodeAvif(buffer: Buffer | ArrayBuffer): Promise<Image>;
/**
 * Decode JPEG bytes to image data.
 * @param {Buffer|ArrayBuffer} buffer - Encoded JPEG bytes
 * @returns {Promise<Image>} Decoded image
 */
export declare function decodeJpeg(buffer: Buffer | ArrayBuffer): Promise<Image>;
/**
 * Decode JXL bytes to image data.
 * @param {Buffer|ArrayBuffer} buffer - Encoded JXL bytes
 * @returns {Promise<Image>} Decoded image
 */
export declare function decodeJxl(buffer: Buffer | ArrayBuffer): Promise<Image>;
/**
 * Decode PNG bytes to image data.
 * @param {Buffer|ArrayBuffer} buffer - Encoded PNG bytes
 * @returns {Promise<Image>} Decoded image
 */
export declare function decodePng(buffer: Buffer | ArrayBuffer): Promise<Image>;
/**
 * Decode WebP bytes to image data.
 * @param {Buffer|ArrayBuffer} buffer - Encoded WebP bytes
 * @returns {Promise<Image>} Decoded image
 */
export declare function decodeWebp(buffer: Buffer | ArrayBuffer): Promise<Image>;
/**
 * Encode image data as AVIF.
 * @param {Image} data - Image to encode
 * @param {EncoderOptions} [options] - libavif encoder options
 * @param {number} [threads] - Thread count, see `Settings.threads`
 * @returns {Promise<ArrayBuffer>} Encoded AVIF bytes
 */
export declare function encodeAvif(data: Image, options?: EncoderOptions, threads?: number): Promise<ArrayBuffer>;
/**
 * Encode image data as JPEG (mozjpeg).
 * @param {Image} data - Image to encode
 * @param {EncoderOptions} [options] - mozjpeg encoder options
 * @returns {Promise<ArrayBuffer>} Encoded JPEG bytes
 */
export declare function encodeJpeg(data: Image, options?: EncoderOptions): Promise<ArrayBuffer>;
/**
 * Encode image data as JXL.
 * @param {Image} data - Image to encode
 * @param {EncoderOptions} [options] - libjxl encoder options
 * @param {number} [threads] - Thread count, see `Settings.threads`
 * @returns {Promise<ArrayBuffer>} Encoded JXL bytes
 */
export declare function encodeJxl(data: Image, options?: EncoderOptions, threads?: number): Promise<ArrayBuffer>;
/**
 * Encode/optimise image data as PNG (oxipng).
 * @param {Image} data - Image to encode
 * @param {EncoderOptions} [options] - oxipng optimiser options
 * @param {number} [threads] - Thread count, see `Settings.threads`
 * @returns {Promise<ArrayBuffer>} Optimised PNG bytes
 */
export declare function encodePng(data: Image, options?: EncoderOptions, threads?: number): Promise<ArrayBuffer>;
/**
 * Encode image data as WebP.
 * @param {Image} data - Image to encode
 * @param {EncoderOptions} [options] - libwebp encoder options
 * @returns {Promise<ArrayBuffer>} Encoded WebP bytes
 */
export declare function encodeWebp(data: Image, options?: EncoderOptions): Promise<ArrayBuffer>;
/**
 * Check skip condition for a vinyl stream object.
 * Skip if: not the right extension, empty file, or a stream/null.
 *
 * @param {VinylFile} file - Vinyl file object passing through
 * @param {string[]} exts - Array of dot-prefixed extensions to allow, e.g. ['.jpg']
 * @returns {boolean} true if the file should be skipped
 */
export declare function checkSkip(file: VinylFile, exts: string[]): boolean;
/**
 * Colorized console logger.
 *
 * @param {string} owner - The plugin/function name
 * @param {VinylFile} file - Vinyl file object
 * @param {string} message - The log message
 * @param {'log'|'error'} [method='log'] - console method to use
 */
export declare function log(owner: string, file: VinylFile, message: string, method?: 'log' | 'error'): void;
/**
 * Handle an error inside a gulp transform stream.
 *
 * @param {string} owner - The plugin/function name
 * @param {VinylFile} file - Vinyl file object
 * @param {(error: Error) => void} next - The transform callback
 * @param {unknown} error - The caught error (any thrown value)
 */
export declare function handleError(owner: string, file: VinylFile, next: (error: Error) => void, error: unknown): void;
/**
 * Pass-through transform (no-op).
 * Returned by optimize functions when not in production mode.
 *
 * @returns {Transform}
 */
export declare function passThrough(): Transform;
