/**
 * @localnerve/gulp-images — responsive
 *
 * Copyright (c) 2025 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import path from 'node:path';
import { Transform } from 'node:stream';
import resize from '@jsquash/resize';
import Vinyl from 'vinyl';
import {
  decodeAvif, decodeJpeg, decodeJxl, decodePng, decodeWebp,
  encodeAvif, encodeJpeg, encodeJxl, encodePng, encodeWebp,
  handleError, log, passThrough } from '../utils.js';
import { readConfig, readResize, renamePath } from './config.js';

const pluginName = '@localnerve/responsive';

/** @type {Record<string, (buffer: Buffer) => Promise<import('../utils.js').Image>>} */
const decoders = {
  '.avif': decodeAvif,
  '.jpeg': decodeJpeg,
  '.jpg': decodeJpeg,
  '.jxl': decodeJxl,
  '.png': decodePng,
  '.webp': decodeWebp
};

/** @type {Record<string, string>} */
const mimeTypes = {
  avif: 'image/avif',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  jxl: 'image/jxl',
  png: 'image/png',
  webp: 'image/webp'
};

/**
 * JPEG has no transparency, so blend transparent pixels onto black.
 * @param {ImageData} image - Resized image, not modified
 * @returns {ImageData} Opaque image
 */
function flatten(image) {
  const data = new Uint8ClampedArray(image.data);
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha !== 255) {
      data[i] = data[i] * alpha / 255;
      data[i + 1] = data[i + 1] * alpha / 255;
      data[i + 2] = data[i + 2] * alpha / 255;
      data[i + 3] = 255;
    }
  }
  return new ImageData(data, image.width, image.height);
}

/**
 * @param {ImageData} image - Resized image
 * @param {string} format - Output format, a key of `mimeTypes`
 * @param {import('../utils.js').ResponsiveUnit} unit - Variant config
 * @param {number} [threads] - Thread count, see `Settings.threads`
 * @returns {Promise<ArrayBuffer>} Encoded bytes
 */
async function encode(image, format, unit, threads) {
  const { quality = 80, progressive } = unit;
  switch (format) {
    case 'jpg':
    case 'jpeg':
      return encodeJpeg(flatten(image), progressive === undefined ? { quality } : { quality, progressive });
    case 'webp':
      return encodeWebp(image, { quality });
    case 'avif':
      return encodeAvif(image, { quality }, threads);
    case 'jxl':
      return encodeJxl(image, { quality }, threads);
    case 'png':
      return encodePng(image, { level: 1 }, threads); // lossless; optimize.png can go further
    default:
      throw new Error(`Unsupported output format "${format}". Supported: ${Object.keys(mimeTypes).join(', ')}.`);
  }
}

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
export function responsive (settings, output) {
  const { responsiveConfig = {}, threads } = settings;
  const units = readConfig(responsiveConfig);
  if (units.length === 0) { return passThrough(); }

  const unused = new Set(units.map(unit => unit.name));

  const stream = new Transform({
    objectMode: true,
    transform: async (file, encoding, next) => {
      if (!file.isBuffer()) { return next(null, file); }

      const matched = units.filter(unit => path.matchesGlob(file.relative, unit.name));
      if (matched.length === 0) { return next(null, file); }

      try {
        const decode = decoders[file.extname.toLowerCase()];
        if (!decode) {
          throw new Error(`Can't resize ${file.extname || 'files without an extension'}. Supported: ${Object.keys(decoders).join(', ')}.`);
        }
        const image = /** @type {ImageData} */ (await decode(file.contents));
        const key = path.parse(file.relative).name;

        for (const unit of matched) {
          unused.delete(unit.name);
          const size = readResize(unit, image);
          if (!size) {
            log(pluginName, file, `skipped ${unit.width ?? 'auto'}x${unit.height ?? 'auto'}, larger than the source`);
            continue;
          }

          const resized = size.width === image.width && size.height === image.height
            ? image
            // 'contain' fills the target size and crops what overflows
            : await resize(image, { ...size, fitMethod: 'contain', linearRGB: false });
          const relative = renamePath(file.relative, unit.rename);
          const formats = [unit.format ?? path.extname(relative).slice(1).toLowerCase()].flat();

          for (const format of formats) {
            const newFile = new Vinyl({
              cwd: file.cwd,
              base: file.base,
              path: path.join(file.base, relative),
              contents: Buffer.from(await encode(resized, format, unit, threads))
            });
            if (unit.format) { newFile.extname = `.${format}`; }

            if (output) {
              output[key] ??= {};
              output[key][/** @type {number} */ (unit.width ?? size.width)] = {
                basename: newFile.basename,
                mimeType: mimeTypes[format]
              };
            }
            log(pluginName, file, `resized to ${size.width}x${size.height}, ${newFile.relative}`);
            stream.push(newFile);
          }
        }
        next();
      } catch (error) {
        handleError(pluginName, file, next, error);
      }
    },
    flush: done => {
      if (unused.size > 0) {
        console.log(`${pluginName}: no images matched ${[...unused].join(', ')}`);
      }
      done();
    }
  });
  return stream;
}
