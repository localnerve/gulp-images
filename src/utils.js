/**
 * @localnerve/gulp-images — shared utilities.
 *
 * Copyright (c) 2025 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import path from 'node:path';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Transform } from 'node:stream';
import { simd, relaxedSimd } from 'wasm-feature-detect';
import decodeAvifWasm, { init as initAvifDecode } from '@jsquash/avif/decode.js';
import encodeAvifWasm, { init as initAvifEncode } from '@jsquash/avif/encode.js';
import decodeJpegWasm, { init as initJpegDecode } from '@jsquash/jpeg/decode.js';
import encodeJpegWasm, { init as initJpegEncode } from '@jsquash/jpeg/encode.js';
import decodeJxlWasm, { init as initJxlDecode } from '@jsquash/jxl/decode.js';
import encodeJxlWasm, { init as initJxlEncode } from '@jsquash/jxl/encode.js';
import decodePngWasm, { init as initPngDecode } from '@jsquash/png/decode.js';
import encodePngWasm, { init as initPngEncode } from '@jsquash/oxipng/optimise.js';
import decodeWebpWasm, { init as initWebpDecode } from '@jsquash/webp/decode.js';
import encodeWebpWasm, { init as initWebpEncode } from '@jsquash/webp/encode.js';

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
 * @property {Record<string, Array<{ width: number } & Record<string, unknown>>>} [responsiveConfig] - Forwarded to gulp-responsive, keyed by original filename
 * @property {EncoderOptions} [svgoOptions] - svgo options for optimize.svg
 * @property {EncoderOptions} [mozjpegOptions] - mozjpeg options (optimize.jpeg, transform decodes)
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
// ---------------------------------------------------------------------------

/**
 * Decode AVIF bytes to image data.
 * @param {Buffer|ArrayBuffer} buffer - Encoded AVIF bytes
 * @returns {Promise<Image>} Decoded image (rejects if the codec returns no image data)
 */
export async function decodeAvif(buffer) {
  const data = await decodeAvifWasm(/** @type {ArrayBuffer} */ (buffer));
  if (!data) { throw new Error('avif decode failed: codec returned no image data'); }
  return data;
}

/**
 * Decode JPEG bytes to image data.
 * @param {Buffer|ArrayBuffer} buffer - Encoded JPEG bytes
 * @returns {Promise<Image>} Decoded image
 */
export async function decodeJpeg(buffer) {
  return decodeJpegWasm(/** @type {ArrayBuffer} */ (buffer));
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
  return decodePngWasm(/** @type {ArrayBuffer} */ (buffer));
}

/**
 * Decode WebP bytes to image data.
 * @param {Buffer|ArrayBuffer} buffer - Encoded WebP bytes
 * @returns {Promise<Image>} Decoded image
 */
export async function decodeWebp(buffer) {
  return decodeWebpWasm(/** @type {ArrayBuffer} */ (buffer));
}

/**
 * Encode image data as AVIF.
 * @param {Image} data - Image to encode
 * @param {EncoderOptions} [options] - libavif encoder options
 * @returns {Promise<ArrayBuffer>} Encoded AVIF bytes
 */
export async function encodeAvif(data, options) {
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
 * @returns {Promise<ArrayBuffer>} Encoded JXL bytes
 */
export async function encodeJxl(data, options) {
  return encodeJxlWasm(/** @type {ImageData} */ (data), options);
}

/**
 * Encode/optimise image data as PNG (oxipng).
 * @param {Image} data - Image to encode
 * @param {EncoderOptions} [options] - oxipng optimiser options
 * @returns {Promise<ArrayBuffer>} Optimised PNG bytes
 */
export async function encodePng(data, options) {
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

// ---------------------------------------------------------------------------
// WASM codec paths relative to a base directory
// ---------------------------------------------------------------------------
const WASM_PATHS = {
  avifDecode: 'node_modules/@jsquash/avif/codec/dec/avif_dec.wasm',
  avifEncode: 'node_modules/@jsquash/avif/codec/enc/avif_enc.wasm',
  jpegDecode: 'node_modules/@jsquash/jpeg/codec/dec/mozjpeg_dec.wasm',
  jpegEncode: 'node_modules/@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm',
  jxlDecode: 'node_modules/@jsquash/jxl/codec/dec/jxl_dec.wasm',
  jxlEncode: 'node_modules/@jsquash/jxl/codec/enc/jxl_enc.wasm',
  pngDecode: 'node_modules/@jsquash/png/codec/pkg/squoosh_png_bg.wasm',
  pngEncode: 'node_modules/@jsquash/oxipng/codec/pkg/squoosh_oxipng_bg.wasm',
  webpDecode: 'node_modules/@jsquash/webp/codec/dec/webp_dec.wasm',
  webpEncode: 'node_modules/@jsquash/webp/codec/enc/webp_enc.wasm',
  webpEncodeSIMD: 'node_modules/@jsquash/webp/codec/enc/webp_enc_simd.wasm'
};

/**
 * Initialize all WASM codec modules.
 * Call this once before running any image transforms.
 *
 * @param {string} [wasmBasePath] - Absolute path to the directory that contains
 *   the `node_modules` folder where the @jsquash packages are installed.
 *   Defaults to `process.cwd()`, falling back to walking up from this package's
 *   own location (covers symlinked/monorepo installs where cwd's node_modules
 *   does not contain the @jsquash packages).
 */
export async function initWasmModules(wasmBasePath) {
  let base = wasmBasePath;

  if (!base) {
    const probe = WASM_PATHS.avifDecode; // any codec path proves the base is right
    const candidates = [process.cwd()];
    for (let dir = path.dirname(fileURLToPath(import.meta.url)); ; dir = path.dirname(dir)) {
      candidates.push(dir);
      if (dir === '/') { break; }
    }
    base = candidates.find(c => existsSync(path.join(c, probe))) ?? process.cwd();
  }

  /** @param {string} rel */
  const resolve = rel => path.join(base, rel);

  // Test simd support
  const simdSupport = await Promise.allSettled([simd(), relaxedSimd()]);
  const hasSimdSupport = simdSupport.some(r => r.status === 'fulfilled' && r.value);

  // jSquash init() accepts a pre-compiled WebAssembly.Module at runtime, but its
  // .d.ts only declares the options-object overload — cast each module.
  /** @param {WebAssembly.Module} mod */
  const asModuleOpts = mod => /** @type {EmscriptenWasm.ModuleOpts} */ (mod);

  const avifDecWasmModule = await WebAssembly.compile(await fs.readFile(resolve(WASM_PATHS.avifDecode)));
  await initAvifDecode(asModuleOpts(avifDecWasmModule));

  const avifEncWasmModule = await WebAssembly.compile(await fs.readFile(resolve(WASM_PATHS.avifEncode)));
  await initAvifEncode(asModuleOpts(avifEncWasmModule));

  const jpegDecWasmModule = await WebAssembly.compile(await fs.readFile(resolve(WASM_PATHS.jpegDecode)));
  await initJpegDecode(asModuleOpts(jpegDecWasmModule));

  const jpegEncWasmModule = await WebAssembly.compile(await fs.readFile(resolve(WASM_PATHS.jpegEncode)));
  await initJpegEncode(asModuleOpts(jpegEncWasmModule));

  const jxlDecWasmModule = await WebAssembly.compile(await fs.readFile(resolve(WASM_PATHS.jxlDecode)));
  await initJxlDecode(asModuleOpts(jxlDecWasmModule));

  const jxlPath = WASM_PATHS.jxlEncode; // only single threaded for now
  const jxlEncWasmModule = await WebAssembly.compile(await fs.readFile(resolve(jxlPath)));
  await initJxlEncode(asModuleOpts(jxlEncWasmModule));

  const pngDecWasmModule = await WebAssembly.compile(await fs.readFile(resolve(WASM_PATHS.pngDecode)));
  await initPngDecode(asModuleOpts(pngDecWasmModule));

  const oxipngWasmModule = await WebAssembly.compile(await fs.readFile(resolve(WASM_PATHS.pngEncode)));
  await initPngEncode(asModuleOpts(oxipngWasmModule));

  const webpDecWasmModule = await WebAssembly.compile(await fs.readFile(resolve(WASM_PATHS.webpDecode)));
  await initWebpDecode(asModuleOpts(webpDecWasmModule));

  // use SIMD variant if supported (~10 % faster)
  const webpPath = hasSimdSupport ? WASM_PATHS.webpEncodeSIMD : WASM_PATHS.webpEncode;
  const webpEncWasmModule = await WebAssembly.compile(await fs.readFile(resolve(webpPath)));
  await initWebpEncode(asModuleOpts(webpEncWasmModule));
}
