/**
 * @localnerve/gulp-images — optimize/jpeg
 *
 * Copyright (c) 2025 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import { Transform } from 'node:stream';
/**
 * Gulp Transform that re-encodes JPEG files using mozjpeg, which is lossy (via @jsquash/jpeg).
 * When `settings.prod` is false, files pass through unchanged.
 *
 * mozjpeg options reference:
 * https://github.com/jamsinclair/jSquash/blob/main/packages/jpeg/meta.ts
 *
 * @param {import('../utils.js').Settings} settings - Build settings
 * @returns {Transform} A Node.js Transform stream in object mode
 */
export declare function jpeg(settings: import('../utils.js').Settings): Transform;
