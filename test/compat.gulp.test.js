/**
 * Compatibility tests — driving @localnerve/gulp-images transforms with real
 * Gulp (optional peer dependency).
 *
 * node-build-stream is the official driver; this suite only proves the library
 * still works when piped through gulp 5, which many existing projects use.
 *
 * Copyright (c) 2026 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { Writable } from 'node:stream';
import gulp from 'gulp';
import { transform } from '../src/index.js';
import { initWasmModules } from '../src/utils.js';
import { FIXTURES } from './helpers.js';

// Initialize WASM once for all compat tests
before(async () => {
  await initWasmModules();
});

describe('gulp compatibility', () => {
  describe('transform.toWebp driven by gulp.src', () => {
    let result;

    before(async () => {
      const files = [];
      const sink = new Writable({
        objectMode: true,
        write(file, _enc, cb) { files.push(file); cb(); }
      });
      await new Promise((resolve, reject) => {
        const stream = gulp
          .src(path.join(FIXTURES, 'sample.png'), { encoding: false })
          .pipe(transform.toWebp({ webpOptions: { quality: 75 } }));
        stream.pipe(sink);
        sink.on('finish', resolve);
        stream.on('error', reject);
      });
      result = files.at(-1);
    });

    it('emits a file with .webp extension', () => {
      assert.equal(result.extname, '.webp');
    });

    it('contents are a Buffer with WebP magic bytes', () => {
      const buf = result.contents;
      assert.ok(Buffer.isBuffer(buf), 'contents should be a Buffer');
      assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF');
      assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP');
    });
  });
});
