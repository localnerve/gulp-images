/**
 * Tests for optimize/svg — @localnerve/gulp-images
 *
 * Copyright (c) 2025 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { svg } from '../src/optimize/index.js';
import { vinylFile, pipeFile } from './helpers.js';

describe('optimize/svg', () => {
  // prod: false — pass-through
  describe('when prod is false', () => {
    it('passes the file through unchanged', async () => {
      const file = await vinylFile('sample.svg');
      const originalSize = file.contents.length;

      const transform = svg({ prod: false });
      const result = await pipeFile(transform, file);

      assert.equal(result.contents.length, originalSize, 'file should be unchanged in non-prod mode');
      assert.equal(result.extname, '.svg');
    });
  });

  // prod: true, pretty: true — options are applied
  describe('when prod is true with pretty-print options', () => {
    let file;
    let result;

    before(async () => {
      file = await vinylFile('sample.svg');

      const transform = svg({
        prod: true,
        svgoOptions: {
          js2svg: { pretty: true }
        }
      });
      result = await pipeFile(transform, file);
    });

    it('returns a Vinyl file with .svg extension', () => {
      assert.equal(result.extname, '.svg');
    });

    it('applies the options', () => {
      assert.match(result.contents.toString('utf8'), /\n +<circle/, 'expected indented output');
    });

    it('output is valid UTF-8 XML starting with <svg', () => {
      const text = result.contents.toString('utf8').trim();
      assert.ok(text.startsWith('<svg'), `expected SVG output, got: ${text.slice(0, 40)}`);
    });
  });

  // Wrong extension — should pass through
  describe('when the file is not an SVG', () => {
    it('passes non-svg files through unchanged', async () => {
      const file = await vinylFile('sample.jpg');
      const originalSize = file.contents.length;

      const transform = svg({ prod: true, svgoOptions: {} });
      const result = await pipeFile(transform, file);

      assert.equal(result.contents.length, originalSize, 'non-svg file should not be touched');
    });
  });

  describe('options', () => {
    const SOURCE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9" width="9" height="9"><title>T</title>' +
      '<script>run()</script><path id="keep" d="M0 0h5v5z"/></svg>';

    const run = async (svgoOptions, source = SOURCE) => {
      const file = await vinylFile('sample.svg');
      file.contents = Buffer.from(source);
      const result = await pipeFile(svg({ prod: true, svgoOptions }), file);
      return result.contents.toString('utf8');
    };

    for (const [name, options] of Object.entries({
      'no options': undefined,
      'empty options': {},
      'preset-default': { plugins: ['preset-default'] },
      'other plugins disabled': { disable: ['cleanupIds'] }
    })) {
      it(`keeps title and script with ${name}`, async () => {
        const text = await run(options);
        assert.match(text, /<title>T<\/title>/);
        assert.match(text, /<script>/);
      });
    }

    for (const [name, options] of Object.entries({
      enable: { enable: ['removeTitle', 'removeScriptElement'] },
      'svgo-style plugins': { plugins: ['preset-default', { name: 'removeTitle' }, 'removeScripts'] }
    })) {
      it(`removes title and script when asked through ${name}`, async () => {
        assert.doesNotMatch(await run(options), /<title|<script/);
      });
    }

    it('supports preset-default overrides and extra plugins', async () => {
      const text = await run({
        plugins: [{ name: 'preset-default', params: { overrides: { cleanupIds: false } } }, 'removeDimensions']
      });
      assert.match(text, /id="keep"/);
      assert.doesNotMatch(text, /width=/);
    });

    it('ignores path', async () => {
      assert.equal(await run({ path: 'x.svg' }), await run({}));
    });

    it('emits an error for unsupported options', async () => {
      await assert.rejects(run({ plugins: [{ name: 'custom', fn: () => ({}) }] }), { name: 'PluginError', message: /custom/ });
      await assert.rejects(run({ js2svg: { indent: 4 } }), { name: 'PluginError', message: /indent/ });
    });

    it('emits an error for invalid SVG unless strict is false', async () => {
      await assert.rejects(run({}, '<svg><g></svg>'), { name: 'PluginError', message: /invalid SVG/ });
      assert.equal(await run({ strict: false }, '<svg><g></svg>'), '<svg><g></svg>');
    });
  });
});
