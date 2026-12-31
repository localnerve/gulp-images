/**
 * Tests for settings.threads — @localnerve/gulp-images
 *
 * The thread count is process-wide, so these stay in their own file:
 * node --test runs each file in its own process.
 *
 * Copyright (c) 2026 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { avif, jxl, png } from '../src/optimize/index.js';
import { toAvif, toJxl } from '../src/transform/index.js';
import { decodeAvif, decodeJxl, decodePng } from '../src/utils.js';
import { vinylFile, pipeFile } from './helpers.js';

const threads = 2;

describe('settings.threads', () => {
  // Runs first: a rejected value must not become the process-wide count
  for (const bad of [0, 1.5, '4']) {
    it(`emits an error for ${JSON.stringify(bad)}`, async () => {
      await assert.rejects(
        pipeFile(toAvif({ threads: bad }), await vinylFile('sample.jpg')),
        { name: 'PluginError', message: /whole number above 0/ }
      );
    });
  }

  it('encodes avif, jxl and png at the same time, from a cold start', async () => {
    const settings = { prod: true, threads };
    const files = await Promise.all([
      pipeFile(avif(settings), await vinylFile('sample.avif')),
      pipeFile(jxl(settings), await vinylFile('sample.jxl')),
      pipeFile(png(settings), await vinylFile('sample.png')),
      pipeFile(toAvif(settings), await vinylFile('hero-main-800.jpg')),
      pipeFile(toJxl(settings), await vinylFile('hero-main-800.png'))
    ]);
    const decoders = [decodeAvif, decodeJxl, decodePng, decodeAvif, decodeJxl];
    const images = await Promise.all(files.map((file, i) => decoders[i](file.contents)));
    assert.deepEqual(images.map(image => image.width), [200, 512, 200, 800, 800]);
  });

  it('emits an error for a different count, and keeps working after it', async () => {
    await assert.rejects(
      pipeFile(toJxl({ threads: threads + 1 }), await vinylFile('sample.jpg')),
      { name: 'PluginError', message: /already encodes with 2/ }
    );
    const result = await pipeFile(toJxl({ threads }), await vinylFile('sample.jpg'));
    assert.equal((await decodeJxl(result.contents)).width, 200);
  });

  it('uses the running threads when a later pipeline leaves the setting out', async () => {
    const result = await pipeFile(toAvif({}), await vinylFile('sample.jpg'));
    assert.equal((await decodeAvif(result.contents)).width, 200);
  });
});
