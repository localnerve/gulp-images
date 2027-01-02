/**
 * @localnerve/gulp-images — optimize/svg
 *
 * Copyright (c) 2025 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import { Transform } from 'node:stream';
import { optimize as svgOptimize } from 'svgtidy';
import { checkSkip, log, handleError, passThrough } from '../utils.js';

const pluginName = '@localnerve/optimize-svg';

// svgtidy removes these by default. Titles are read by screen readers and scripts
// can drive the image, so they stay unless the settings ask for their removal.
const KEEP = ['removeTitle', 'removeScriptElement'];

/**
 * Translate `settings.svgoOptions` to svgtidy options.
 * Invalid SVG is an error unless `strict` is set to false.
 *
 * @param {import('../utils.js').EncoderOptions} [svgoOptions] - User options, svgo style or svgtidy style
 * @returns {import('svgtidy').OptimizeOptions} Options for svgtidy
 */
function toSvgtidyOptions (svgoOptions) {
  const settings = { ...svgoOptions };
  delete settings.path; // svgo took a path, svgtidy rejects it
  const options = /** @type {import('svgtidy').OptimizeOptions} */ (settings);
  const requested = [...(options.enable ?? []), ...(options.plugins ?? [])]
    .map(plugin => typeof plugin === 'string' ? plugin : plugin?.name)
    .map(name => name === 'removeScripts' ? 'removeScriptElement' : name); // svgo's name

  return {
    strict: true,
    ...options,
    disable: [...KEEP.filter(name => !requested.includes(name)), ...(options.disable ?? [])]
  };
}

/**
 * Gulp Transform that optimizes SVG files using svgtidy.
 * When `settings.prod` is false (non-production), files pass through unchanged.
 *
 * @param {import('../utils.js').Settings} settings - Build settings
 * @returns {Transform} A Node.js Transform stream in object mode
 */
export function svg (settings) {
  const { prod, svgoOptions } = settings;

  if (prod) {
    return new Transform({
      objectMode: true,
      transform: async (file, encoding, next) => {
        if (checkSkip(file, ['.svg'])) { return next(null, file); }
        if (file.isBuffer()) {
          try {
            const originalLen = file.contents.length;
            const result = svgOptimize(file.contents.toString('utf8'), toSvgtidyOptions(svgoOptions));
            file.contents = Buffer.from(result);
            const optimizedLen = file.contents.length;
            const reductionPerc = (((originalLen - optimizedLen) / originalLen) * 100).toFixed(2);

            log(pluginName, file, `svg optimized (${reductionPerc}%)`);
            next(null, file);
          } catch (error) {
            handleError(pluginName, file, next, error);
          }
        }
      }
    });
  }

  return passThrough();
}
