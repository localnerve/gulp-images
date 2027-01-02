/**
 * @localnerve/gulp-images — shared utilities.
 *
 * Copyright (c) 2025 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import path from 'node:path';
import { Transform } from 'node:stream';
import decodeAvifWasm from '@jsquash/avif/decode.js';
import encodeAvifWasm, { init as initAvifEncode } from '@jsquash/avif/encode.js';
import decodeJpegWasm from '@jsquash/jpeg/decode.js';
import encodeJpegWasm from '@jsquash/jpeg/encode.js';
import decodeJxlWasm from '@jsquash/jxl/decode.js';
import encodeJxlWasm, { init as initJxlEncode } from '@jsquash/jxl/encode.js';
import decodePngWasm from '@jsquash/png/decode.js';
import encodePngWasm, { init as initPngEncode } from '@jsquash/oxipng/optimise.js';
import decodeWebpWasm from '@jsquash/webp/decode.js';
import encodeWebpWasm from '@jsquash/webp/encode.js';
import { applyOrientation, avifOrientation, jpegOrientation, pngOrientation, webpOrientation } from './orientation.js';

/**
 * Minimal local stand-in for the (retired) `plugin-error` package.
 * Carries the plugin name and a no-color message; stream runners surface it on
 * the pipeline's 'error' event like any other Error.
 */
class PluginError extends Error {
  /**
   * @param {string} plugin - The plugin/function that raised the error
   * @param {string} message - Error message
   * @param {{ showStack?: boolean }} [options]
   */
  constructor(plugin, message, options = {}) {
    super(message);
    this.name = 'PluginError';
    this.plugin = plugin;
    /** @type {boolean} */
    this.showStack = Boolean(options.showStack);
  }
}

// ---------------------------------------------------------------------------
// Shared typings for the public surface
// ---------------------------------------------------------------------------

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
 * defined upstream. See docs/codec-options.md for every option and default.
 *
 * @typedef {Record<string, unknown>} EncoderOptions
 */

/**
 * Parts of a path relative to its base, for `ResponsiveUnit.rename`.
 *
 * @typedef {Object} RenameParts
 * @property {string} [dirname] - Directory
 * @property {string} [prefix] - Text before the basename
 * @property {string} [basename] - Filename without extension
 * @property {string} [suffix] - Text after the basename
 * @property {string} [extname] - Extension including the leading dot
 */

/**
 * One responsive variant.
 *
 * @typedef {Object} ResponsiveUnit
 * @property {number|string} [width] - Pixels, or a percentage such as '50%'
 * @property {number|string} [height] - Pixels or a percentage. With `width` too, the image is cropped to fit.
 * @property {boolean} [withoutEnlargement] - Error if the variant is larger than the source (default: true)
 * @property {boolean} [skipOnEnlargement] - Skip such a variant instead of raising an error (default: false)
 * @property {string|RenameParts|((parts: Required<Omit<RenameParts, 'prefix'|'suffix'>> & { origin: string }) => string|RenameParts)} [rename] - New name
 * @property {string|string[]} [format] - jpeg, png, webp, avif or jxl (default: from the filename)
 * @property {number} [quality] - 0 to 100, for every format except png (default: 80)
 * @property {boolean} [progressive] - Progressive JPEG (default: true)
 * @property {string} [kernel] - lanczos3, mitchell, cubic or linear (default: lanczos3)
 */

/**
 * Build settings accepted by every optimize/transform/responsive function.
 * Pass a single shared settings object to the whole pipeline; each function
 * reads only the keys it uses.
 *
 * @typedef {Object} Settings
 * @property {boolean} [prod] - Enable optimizers (default: no-op pass-through)
 * @property {number} [threads] - Threads for avif, jxl and png encoding (default: one thread). Applies to the whole process; the first value used wins.
 * @property {Record<string, ResponsiveUnit|ResponsiveUnit[]>|Array<ResponsiveUnit & { name: string }>} [responsiveConfig] - Variants to generate, keyed by filename or glob
 * @property {EncoderOptions} [svgoOptions] - svgtidy or svgo-style options for optimize.svg
 * @property {EncoderOptions} [mozjpegOptions] - mozjpeg options for optimize.jpeg
 * @property {EncoderOptions} [oxipngOptions] - oxipng options for optimize.png
 * @property {EncoderOptions} [webpOptions] - libwebp options (optimize.webp, transform.toWebp)
 * @property {EncoderOptions} [avifOptions] - libavif options (optimize.avif, transform.toAvif)
 * @property {EncoderOptions} [jxlOptions] - libjxl options (optimize.jxl, transform.toJxl)
 */

// ---------------------------------------------------------------------------
// Codec wrappers with explicit types.
// The raw @jsquash signatures are browser-oriented (ImageData | null returns,
// per-codec option overloads); these wrappers type the surface this library
// actually uses: Buffer in, ImageData out, open encode options in.
// jSquash loads each codec's WASM on first use; there is no init step.
// Decoded images are always upright: any rotation in the file is applied.
// ---------------------------------------------------------------------------

/**
 * Decode AVIF bytes to image data.
 * @param {Buffer|ArrayBuffer} buffer - Encoded AVIF bytes
 * @returns {Promise<Image>} Decoded image (rejects if the codec returns no image data)
 */
export async function decodeAvif(buffer) {
  const data = await decodeAvifWasm(/** @type {ArrayBuffer} */ (buffer));
  if (!data) { throw new Error('avif decode failed: codec returned no image data'); }
  return applyOrientation(data, avifOrientation(buffer));
}

/**
 * Decode JPEG bytes to image data.
 * @param {Buffer|ArrayBuffer} buffer - Encoded JPEG bytes
 * @returns {Promise<Image>} Decoded image
 */
export async function decodeJpeg(buffer) {
  return applyOrientation(await decodeJpegWasm(/** @type {ArrayBuffer} */ (buffer)), jpegOrientation(buffer));
}

/**
 * Decode JXL bytes to image data.
 * @param {Buffer|ArrayBuffer} buffer - Encoded JXL bytes
 * @returns {Promise<Image>} Decoded image
 */
export async function decodeJxl(buffer) {
  return decodeJxlWasm(/** @type {ArrayBuffer} */ (buffer));
}

/**
 * Decode PNG bytes to image data.
 * @param {Buffer|ArrayBuffer} buffer - Encoded PNG bytes
 * @returns {Promise<Image>} Decoded image
 */
export async function decodePng(buffer) {
  return applyOrientation(await decodePngWasm(/** @type {ArrayBuffer} */ (buffer)), pngOrientation(buffer));
}

/**
 * Decode WebP bytes to image data.
 * @param {Buffer|ArrayBuffer} buffer - Encoded WebP bytes
 * @returns {Promise<Image>} Decoded image
 */
export async function decodeWebp(buffer) {
  return applyOrientation(await decodeWebpWasm(/** @type {ArrayBuffer} */ (buffer)), webpOrientation(buffer));
}

/** @type {number|undefined} The process-wide thread count, set by the first encode that asks for one */
let activeThreads;

/**
 * Wrap a codec's init so its threads start once, on the first encode that asks.
 *
 * jSquash can't change a codec's thread count after its threads start, and a
 * rejected init() drops the running codec. So check for conflicts before calling it.
 *
 * @param {(options: { threads: number }) => Promise<void>} init - The codec's init
 * @returns {(threads?: number) => Promise<void>} Resolves when the codec is ready
 */
function threadStarter(init) {
  /** @type {Promise<void>|undefined} */
  let started;

  return async threads => {
    if (threads === undefined) { return; }
    if (!Number.isInteger(threads) || threads < 1) {
      throw new TypeError(`settings.threads must be a whole number above 0, got ${threads}`);
    }
    activeThreads ??= threads;
    if (threads !== activeThreads) {
      throw new Error(`settings.threads is ${threads}, but this process already encodes with ${activeThreads}. Use one value per process.`);
    }
    started ??= init({ threads }).catch(error => {
      started = undefined; // let the next encode try again
      throw error;
    });
    await started;
  };
}

const startAvifThreads = threadStarter(initAvifEncode);
const startJxlThreads = threadStarter(initJxlEncode);
const startPngThreads = threadStarter(initPngEncode);

/**
 * Encode image data as AVIF.
 * @param {Image} data - Image to encode
 * @param {EncoderOptions} [options] - libavif encoder options
 * @param {number} [threads] - Thread count, see `Settings.threads`
 * @returns {Promise<ArrayBuffer>} Encoded AVIF bytes
 */
export async function encodeAvif(data, options, threads) {
  await startAvifThreads(threads);
  // jSquash's avif encode overloads require the options object when present;
  // always pass one (defaults are applied inside the codec).
  return encodeAvifWasm(/** @type {ImageData} */ (data), options ?? {});
}

/**
 * Encode image data as JPEG (mozjpeg).
 * @param {Image} data - Image to encode
 * @param {EncoderOptions} [options] - mozjpeg encoder options
 * @returns {Promise<ArrayBuffer>} Encoded JPEG bytes
 */
export async function encodeJpeg(data, options) {
  return encodeJpegWasm(/** @type {ImageData} */ (data), options);
}

/**
 * Encode image data as JXL.
 * @param {Image} data - Image to encode
 * @param {EncoderOptions} [options] - libjxl encoder options
 * @param {number} [threads] - Thread count, see `Settings.threads`
 * @returns {Promise<ArrayBuffer>} Encoded JXL bytes
 */
export async function encodeJxl(data, options, threads) {
  await startJxlThreads(threads);
  return encodeJxlWasm(/** @type {ImageData} */ (data), options);
}

/**
 * Encode/optimise image data as PNG (oxipng).
 * @param {Image} data - Image to encode
 * @param {EncoderOptions} [options] - oxipng optimiser options
 * @param {number} [threads] - Thread count, see `Settings.threads`
 * @returns {Promise<ArrayBuffer>} Optimised PNG bytes
 */
export async function encodePng(data, options, threads) {
  await startPngThreads(threads);
  return encodePngWasm(/** @type {ImageData} */ (data), options);
}

/**
 * Encode image data as WebP.
 * @param {Image} data - Image to encode
 * @param {EncoderOptions} [options] - libwebp encoder options
 * @returns {Promise<ArrayBuffer>} Encoded WebP bytes
 */
export async function encodeWebp(data, options) {
  return encodeWebpWasm(/** @type {ImageData} */ (data), options);
}

/**
 * Check skip condition for a vinyl stream object.
 * Skip if: not the right extension, empty file, or a stream/null.
 *
 * @param {VinylFile} file - Vinyl file object passing through
 * @param {string[]} exts - Array of dot-prefixed extensions to allow, e.g. ['.jpg']
 * @returns {boolean} true if the file should be skipped
 */
export function checkSkip(file, exts) {
  return (
    !exts.includes(file.extname.toLowerCase()) ||
    !file.contents || // null contents: skip (previously a latent crash before the isNull check)
    !file.contents.toString('utf8') ||
    file.isStream() ||
    file.isNull()
  );
}

/**
 * Colorized console logger.
 *
 * @param {string} owner - The plugin/function name
 * @param {VinylFile} file - Vinyl file object
 * @param {string} message - The log message
 * @param {'log'|'error'} [method='log'] - console method to use
 */
export function log(owner, file, message, method = 'log') {
  const colors = {
    magenta: '\x1b[35m',
    yellow: '\x1b[33m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    reset: '\x1b[0m'
  };
  const filepath = path.relative(process.cwd(), file.path);
  const now = new Date();
  /** @param {number} i */
  const TN = i => i < 10 ? `0${i}` : i;
  const timestring = `${TN(now.getHours())}:${TN(now.getMinutes())}:${TN(now.getSeconds())}`;

  console[method](
    `[${colors.magenta}${timestring}${colors.reset}] \n${owner}: ${method === 'log' ? colors.green : colors.red}File ${filepath} - ${colors.yellow}${message}${colors.reset}`
  );
}

/**
 * Handle an error inside a gulp transform stream.
 *
 * @param {string} owner - The plugin/function name
 * @param {VinylFile} file - Vinyl file object
 * @param {(error: Error) => void} next - The transform callback
 * @param {unknown} error - The caught error (any thrown value)
 */
export function handleError(owner, file, next, error) {
  const colors = { reset: '\x1b[0m' };
  const filepath = path.relative(process.cwd(), file.path);
  let message = (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string')
    ? error.message
    : String(error);

  if (message) {
    message = message
      .replace('Line:', `${colors.reset}File: ${filepath}\nLine:`)
      .replace(/\n/g, '\n\t')
      .trim();
    log(owner, file, message, 'error');
  }

  next(new PluginError(owner, message));
}

/**
 * Pass-through transform (no-op).
 * Returned by optimize functions when not in production mode.
 *
 * @returns {Transform}
 */
export function passThrough() {
  return new Transform({
    objectMode: true,
    transform: (file, enc, next) => next(null, file)
  });
}
