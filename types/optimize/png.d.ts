/**
 * @localnerve/gulp-images — optimize/png
 *
 * Copyright (c) 2025 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import { Transform } from 'node:stream';
/**
 * Gulp Transform that optimizes PNG files using oxipng (via @jsquash/oxipng).
 * When `settings.prod` is false, files pass through unchanged.
 *
 * oxipng options reference:
 * https://github.com/jamsinclair/jSquash/blob/main/packages/oxipng/meta.ts
 *
 * @param {import('../utils.js').Settings} settings - Build settings
 * @returns {Transform} A Node.js Transform stream in object mode
 */
export declare function png(settings: import('../utils.js').Settings): Transform;
