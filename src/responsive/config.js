/**
 * @localnerve/gulp-images — responsive config handling.
 *
 * Copyright (c) 2026 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import path from 'node:path';

/** Resize kernels by config name, mapped to @jsquash/resize methods */
const kernels = /** @type {const} */ ({
  lanczos3: 'lanczos3',
  mitchell: 'mitchell',
  cubic: 'catrom',
  linear: 'triangle'
});

const supported = [
  'name', 'width', 'height', 'withoutEnlargement', 'skipOnEnlargement',
  'rename', 'format', 'quality', 'progressive', 'kernel'
];

/**
 * @typedef {import('../utils.js').ResponsiveUnit & { name: string }} NamedUnit
 */

/**
 * Flatten the accepted config shapes into one list, and reject options that
 * would otherwise be ignored.
 *
 * @param {NonNullable<import('../utils.js').Settings['responsiveConfig']>} config - Config from settings
 * @returns {NamedUnit[]} One entry per variant
 */
export function readConfig(config) {
  /** @type {NamedUnit[]} */
  const units = Array.isArray(config)
    ? config
    : Object.entries(config).flatMap(([name, value]) =>
      (Array.isArray(value) ? value : [value]).map(unit => ({ ...unit, name })));

  for (const unit of units) {
    const unknown = Object.entries(unit)
      .filter(([key, value]) => !supported.includes(key) && value !== undefined && value !== null && value !== false)
      .map(([key]) => key);
    if (unknown.length > 0) {
      throw new TypeError(`responsiveConfig for '${unit.name}' has unsupported options: ${unknown.join(', ')}. Supported: ${supported.join(', ')}.`);
    }
    if (!unit.name) {
      throw new TypeError('responsiveConfig entries in an array need a name.');
    }
    if (unit.kernel !== undefined && !Object.hasOwn(kernels, unit.kernel)) {
      throw new TypeError(`responsiveConfig for '${unit.name}' has an unsupported kernel: ${unit.kernel}. Supported: ${Object.keys(kernels).join(', ')}.`);
    }
  }
  return units;
}

/**
 * @param {number|string|null|undefined} wanted - Pixels, or a percentage such as '50%'
 * @param {number} original - Size of the source image in pixels
 * @returns {number|undefined} Size in whole pixels
 */
function readSize(wanted, original) {
  if (wanted === undefined || wanted === null) { return undefined; }
  const number = parseFloat(String(wanted));
  const pixels = Math.round(String(wanted).includes('%') ? original * number / 100 : number);
  if (!(pixels >= 1)) { throw new Error(`Wrong size "${wanted}"`); }
  return pixels;
}

/**
 * Work out the resize for one variant.
 *
 * @param {import('../utils.js').ResponsiveUnit} unit - Variant config
 * @param {{ width: number, height: number }} image - Source image size
 * @returns {{ width: number, height: number, method: 'lanczos3'|'mitchell'|'catrom'|'triangle' }|null} Options for
 *   @jsquash/resize, or null to skip the variant
 */
export function readResize(unit, image) {
  const width = readSize(unit.width, image.width);
  const height = readSize(unit.height, image.height);

  if (unit.withoutEnlargement !== false && ((width ?? 0) > image.width || (height ?? 0) > image.height)) {
    if (unit.skipOnEnlargement) { return null; }
    throw new Error(
      `Image enlargement is detected: real size ${image.width}x${image.height}px, required ${width ?? 'auto'}x${height ?? 'auto'}px. ` +
      'Set withoutEnlargement: false to allow it, or skipOnEnlargement: true to skip the variant.'
    );
  }

  return {
    width: width ?? (height ? Math.max(1, Math.round(image.width * height / image.height)) : image.width),
    height: height ?? (width ? Math.max(1, Math.round(image.height * width / image.width)) : image.height),
    method: kernels[/** @type {keyof typeof kernels} */ (unit.kernel ?? 'lanczos3')]
  };
}

/**
 * Rename a file path relative to its base.
 *
 * @param {string} relative - Path relative to the base, e.g. `images/hero.jpg`
 * @param {import('../utils.js').ResponsiveUnit['rename']} rename - New path, path parts, or a function returning either
 * @returns {string} New relative path
 */
export function renamePath(relative, rename) {
  const { dir, name, ext } = path.parse(relative);
  const parts = { dirname: dir || '.', basename: name, extname: ext, origin: relative };
  const change = typeof rename === 'function' ? rename({ ...parts }) : rename;

  if (!change) { return relative; }
  if (typeof change === 'string') { return change; }

  /** @param {string|undefined} template - May refer to the original parts, e.g. `${basename}` */
  const fill = template => (template ?? '').replace(/\$\{(\w+)\}/g,
    (_, key) => parts[/** @type {keyof typeof parts} */ (key)] ?? '');

  return path.join(
    'dirname' in change ? fill(change.dirname) : parts.dirname,
    fill(change.prefix) +
      ('basename' in change ? fill(change.basename) : parts.basename) +
      fill(change.suffix) +
      ('extname' in change ? fill(change.extname) : parts.extname)
  );
}
