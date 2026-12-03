/**
 * Compatibility tests — driving @localnerve/gulp-images transforms with
 * node-build-stream (the official driver).
 *
 * Verifies the library's Transform streams work end-to-end when piped through
 * nbs src()/dest() against real fixture files: optimize, transform, and
 * responsive all consume/emit the File objects nbs produces.
 *
 * Copyright (c) 2026 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { src, dest } from 'node-build-stream';
import { optimize, responsive, transform } from '../src/index.js';
import { initWasmModules } from '../src/utils.js';
import { FIXTURES } from './helpers.js';

// Initialize WASM once for all compat tests
before(async () => {
  await initWasmModules();
});

/**
 * Collect files emitted by a stream without touching the filesystem.
 *
 * @param {...import('node:stream').Stream} streams - A readable source followed by optional transforms
 * @returns {Promise<unknown[]>} The emitted files
 */
async function collect(...streams) {
  const files = [];
  const sink = new Writable({
    objectMode: true,
    write(file, _enc, cb) { files.push(file); cb(); }
  });
  await pipeline(...streams, sink);
  return files;
}

describe('node-build-stream compatibility', () => {
  describe('optimize.svg through nbs src/dest (prod)', () => {
    let tmpDir;
    let written;

    before(async () => {
      tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nbs-compat-'));
      await pipeline(
        src('sample.svg', { cwd: FIXTURES }),
        optimize.svg({ prod: true }),
        dest(tmpDir)
      );
      written = await fs.readFile(path.join(tmpDir, 'sample.svg'), 'utf8');
    });

    it('writes the optimized SVG to disk via nbs dest()', () => {
      assert.ok(written.length > 0, 'written file should be non-empty');
    });

    it('output is valid (minified) SVG', () => {
      assert.match(written, /<svg/i);
    });
  });

  describe('transform.toWebp through nbs src + sink', () => {
    let result;

    before(async () => {
      const files = await collect(
        src('sample.png', { cwd: FIXTURES }),
        transform.toWebp({ webpOptions: { quality: 75 } })
      );
      result = files.at(-1);
    });

    it('emits a file object with .webp extension', () => {
      assert.equal(result.extname, '.webp');
    });

    it('contents are a Buffer with WebP magic bytes', () => {
      const buf = result.contents;
      assert.ok(Buffer.isBuffer(buf), 'contents should be a Buffer');
      assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF');
      assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP');
    });
  });

  describe('responsive through nbs src/dest', () => {
    let tmpDir;
    let outputMeta;

    before(async () => {
      tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nbs-compat-'));
      outputMeta = {};
      await pipeline(
        src('hero-main-800.jpg', { cwd: FIXTURES }),
        responsive.responsive({
          responsiveConfig: {
            'hero-main-800.jpg': [
              { width: 400, quality: 70, rename: { suffix: '-400' } },
              { width: 200, quality: 65, rename: { suffix: '-200' } }
            ]
          }
        }, outputMeta),
        dest(tmpDir)
      );
    });

    it('writes both resized variants to disk via nbs dest()', async () => {
      const names = (await fs.readdir(tmpDir)).sort();
      assert.deepEqual(names, ['hero-main-800-200.jpg', 'hero-main-800-400.jpg']);
    });

    it('populates the output metadata object', () => {
      const keys = Object.keys(outputMeta);
      assert.ok(keys.length > 0, 'output should be populated');
      for (const [width, meta] of Object.entries(outputMeta[keys.at(-1)])) {
        assert.ok(meta.basename && meta.mimeType, `entry ${width} should have basename+mimeType`);
      }
    });
  });

  describe('skip logic through nbs src/dest', () => {
    let tmpDir;

    before(async () => {
      tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nbs-compat-'));
      // prod=false → optimize.jpeg is a pass-through (no re-encode)
      await pipeline(
        src('sample.jpg', { cwd: FIXTURES }),
        optimize.jpeg({}),
        dest(tmpDir)
      );
    });

    it('passes the file through unchanged when not in prod mode', async () => {
      const original = await fs.readFile(path.join(FIXTURES, 'sample.jpg'));
      const writtenOut = await fs.readFile(path.join(tmpDir, 'sample.jpg'));
      assert.deepEqual(writtenOut, original);
    });
  });
});
