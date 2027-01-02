/**
 * @localnerve/gulp-images — optimize/svg
 *
 * Copyright (c) 2025 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import { Transform } from 'node:stream';
/**
 * Gulp Transform that optimizes SVG files using svgtidy.
 * When `settings.prod` is false (non-production), files pass through unchanged.
 *
 * @param {import('../utils.js').Settings} settings - Build settings
 * @returns {Transform} A Node.js Transform stream in object mode
 */
export declare function svg(settings: import('../utils.js').Settings): Transform;
