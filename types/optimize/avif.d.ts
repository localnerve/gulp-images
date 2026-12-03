/**
 * @localnerve/gulp-images — optimize/avif
 *
 * Copyright (c) 2025 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import { Transform } from 'node:stream';
/**
 * Gulp Transform that re-encodes avif files using libavif (via @jsquash/avif).
 * When `settings.prod` is false, files pass through unchanged.
 *
 * avif options reference:
 * https://github.com/jamsinclair/jSquash/blob/main/packages/avif/meta.ts
 *
 * @param {import('../utils.js').Settings} settings - Build settings
 * @returns {Transform} A Node.js Transform stream in object mode
 */
export declare function avif(settings: import('../utils.js').Settings): Transform;
