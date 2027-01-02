/**
 * Render tests for optimize/svg — @localnerve/gulp-images
 *
 * Optimizing must not change how an SVG looks. Each source is rendered before
 * and after with sharp (a dev dependency) and the pixels are compared.
 *
 * Copyright (c) 2027 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { svg } from '../src/optimize/index.js';
import { FIXTURES, vinylFile, pipeFile } from './helpers.js';

const SIZE = 200;
const wrap = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">${body}</svg>`;
const gradient = '<linearGradient id="a"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient>';
const shapes = '<path class="x" d="M5 5h90v40h-90z"/><path class="x" d="M5 55h90v40h-90z"/>';

const SOURCES = {
  'the sample fixture': await fs.readFile(path.join(FIXTURES, 'sample.svg'), 'utf8'),
  // svgtidy 0.4.1 removed these definitions, fixed in 0.4.2, https://github.com/honkinglin/svgtidy/pull/10
  'a gradient used only by a stylesheet': wrap(`<defs>${gradient}<style>.x{fill:url(#a)}</style></defs>${shapes}`),
  'a clip path used only by a stylesheet': wrap(
    `<defs><clipPath id="a"><circle cx="50" cy="50" r="30"/></clipPath><style>.x{clip-path:url(#a)}</style></defs>${shapes}`
  ),
  // OXVG 0.0.11 drops the rest of the path after the exponent
  'an exponent followed by a point': wrap('<path d="M10 10h60v60l1e-2.5h-60z"/>'),
  'nested transforms': wrap(
    '<g transform="translate(50 50)"><g transform="rotate(30) scale(.5)"><path d="M-40-40h80v80h-80z" fill="green" stroke="#000" stroke-width="6"/></g></g>'
  ),
  'a reused symbol': wrap(
    '<symbol id="s" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></symbol><use href="#s" width="50" height="50"/><use href="#s" x="50" y="50" width="50" height="50" fill="red"/>'
  )
};

/**
 * @param {string|Buffer} source - SVG source
 * @returns {Promise<Buffer>} RGB pixels on a white background
 */
const render = (source) => sharp(Buffer.from(source), { density: 144 })
  .resize(SIZE, SIZE, { fit: 'fill' }).flatten({ background: '#fff' }).raw().toBuffer();

/**
 * @param {Buffer} a - Pixels
 * @param {Buffer} b - Pixels
 * @returns {number} Share of channel values that clearly differ, 0 to 1
 */
const difference = (a, b) => {
  assert.equal(a.length, b.length);
  return a.reduce((sum, value, i) => sum + (Math.abs(value - b[i]) > 32 ? 1 : 0), 0) / a.length;
};

describe('optimize/svg rendering', () => {
  for (const [name, source] of Object.entries(SOURCES)) {
    it(`does not change ${name}`, async () => {
      const before = await render(source);
      assert.ok(difference(before, Buffer.alloc(before.length, 255)) > 0.01, 'the source should not render blank');

      const file = await vinylFile('sample.svg');
      file.contents = Buffer.from(source);
      const result = await pipeFile(svg({ prod: true }), file);

      const changed = difference(before, await render(result.contents));
      assert.ok(changed < 0.002, `${(changed * 100).toFixed(2)}% changed: ${result.contents}`);
    });
  }
});
