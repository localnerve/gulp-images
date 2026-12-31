/**
 * Tests for responsiveConfig options — @localnerve/gulp-images
 *
 * Copyright (c) 2026 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import sharp from 'sharp';
import Vinyl from 'vinyl';
import { responsive } from '../src/responsive/index.js';
import { decodeJxl } from '../src/utils.js';
import { FIXTURES, vinylFile } from './helpers.js';

const hero = 'hero-main-800.jpg'; // 800x600

/** Run one file through responsive() and collect every output */
async function run(file, responsiveConfig, output) {
  return Readable.from([file]).compose(responsive({ responsiveConfig }, output)).toArray();
}

/** Describe outputs as `name widthxheight format` */
async function describeFiles(files) {
  return Promise.all(files.map(async file => {
    const { width, height, format } = await sharp(file.contents).metadata();
    return `${file.relative} ${width}x${height} ${format}`;
  }));
}

describe('responsiveConfig', () => {
  const sizes = [
    ['width only', { width: 400 }, '400x300'],
    ['height only', { height: 150 }, '200x150'],
    ['percentages', { width: '50%' }, '400x300'],
    ['numeric strings', { width: '400' }, '400x300'],
    ['width and height, cropped to fit', { width: 300, height: 300 }, '300x300'],
    ['neither, which only re-encodes', { quality: 50 }, '800x600'],
    ['enlargement when allowed', { width: 1000, withoutEnlargement: false }, '1000x750']
  ];
  for (const [name, unit, expected] of sizes) {
    it(`resizes by ${name}`, async () => {
      const files = await run(await vinylFile(hero), { [hero]: unit });
      assert.deepEqual(await describeFiles(files), [`${hero} ${expected} jpeg`]);
    });
  }

  it('keeps the colors of the source', async () => {
    const file = await vinylFile('hero-main-800.png');
    const expected = await sharp(file.contents).resize(400).removeAlpha().raw().toBuffer();
    const [resized] = await run(file, { 'hero-main-800.png': { width: 400 } });
    const actual = await sharp(resized.contents).removeAlpha().raw().toBuffer();
    const squares = expected.reduce((sum, value, i) => sum + (value - actual[i]) ** 2, 0);
    const psnr = 10 * Math.log10(255 ** 2 / (squares / expected.length));
    assert.ok(psnr > 40, `differs from sharp: ${psnr.toFixed(1)} dB`);
  });

  it('crops the center instead of stretching', async () => {
    // Red, green and blue vertical bands: a square crop of the center is all green
    const band = background => ({ create: { width: 100, height: 100, channels: 3, background } });
    const contents = await sharp({ create: { width: 300, height: 100, channels: 3, background: '#0f0' } })
      .composite([{ input: band('#f00'), left: 0, top: 0 }, { input: band('#00f'), left: 200, top: 0 }])
      .png().toBuffer();
    const [file] = await run(
      new Vinyl({ cwd: '/', base: '/', path: '/bands.png', contents }), { 'bands.png': { width: 50, height: 50 } });
    const { dominant } = await sharp(file.contents).stats();
    assert.ok(dominant.g > 200 && dominant.r < 50 && dominant.b < 50, JSON.stringify(dominant));
  });

  it('accepts one entry, a list per file, or a flat list', async () => {
    const unit = { width: 80 };
    for (const config of [{ [hero]: unit }, { [hero]: [unit] }, [{ name: hero, ...unit }]]) {
      assert.equal((await run(await vinylFile(hero), config)).length, 1);
    }
  });

  it('matches globs, and passes other files through', async () => {
    assert.equal((await run(await vinylFile(hero), { 'hero-*.jpg': [{ width: 80 }, { width: 40 }] })).length, 2);
    const other = await vinylFile('sample.jpg');
    assert.deepEqual(await run(other, { 'hero-*.jpg': { width: 80 } }), [other]);
  });

  it('writes several formats and records them', async () => {
    const output = {};
    const files = await run(await vinylFile(hero), {
      [hero]: [{ width: 80, format: ['webp', 'png'] }, { width: 40, format: 'avif' }]
    }, output);
    assert.deepEqual(await describeFiles(files), [
      'hero-main-800.webp 80x60 webp', 'hero-main-800.png 80x60 png', 'hero-main-800.avif 40x30 heif'
    ]);
    assert.equal(output['hero-main-800'][40].mimeType, 'image/avif');

    const [jxl] = await run(await vinylFile(hero), { [hero]: { width: 40, format: 'jxl' } });
    assert.equal(jxl.extname, '.jxl');
    assert.equal((await decodeJxl(jxl.contents)).width, 40);
  });

  it('reads every raster format', async () => {
    for (const extname of ['avif', 'jpg', 'jxl', 'png', 'webp']) {
      const files = await run(await vinylFile(`sample.${extname}`), { 'sample.*': { width: 50, format: 'png' } });
      assert.deepEqual(await describeFiles(files), ['sample.png 50x50 png']);
    }
  });

  const names = [
    ['a suffix', { suffix: '-s' }, 'hero-main-800-s.jpg'],
    ['a prefix and directory', { dirname: 'small', prefix: 's-' }, path.join('small', 's-hero-main-800.jpg')],
    ['a new extension, which sets the format', { extname: '.webp' }, 'hero-main-800.webp'],
    ['a template', { basename: 'x-${basename}' }, 'x-hero-main-800.jpg'],
    ['a string', 'new.png', 'new.png'],
    ['a function', ({ basename, extname }) => `${basename}@1x${extname}`, 'hero-main-800@1x.jpg']
  ];
  for (const [name, rename, expected] of names) {
    it(`renames with ${name}`, async () => {
      const [file] = await run(await vinylFile(hero), { [hero]: { width: 40, rename } });
      assert.equal(file.relative, expected);
    });
  }

  it('keeps transparency in png, and blends it onto black in jpeg', async () => {
    const contents = await sharp({ create: { width: 40, height: 40, channels: 4, background: { r: 200, g: 200, b: 200, alpha: 0.5 } } }).png().toBuffer();
    const file = () => new Vinyl({ cwd: '/', base: '/', path: '/a.png', contents });
    const [png] = await run(file(), { 'a.png': { width: 20 } });
    assert.ok(Math.abs((await sharp(png.contents).ensureAlpha().raw().toBuffer())[3] - 128) <= 1);
    const [jpeg] = await run(file(), { 'a.png': { width: 20, format: 'jpeg' } });
    assert.ok(Math.abs((await sharp(jpeg.contents).raw().toBuffer())[0] - 100) <= 3);
  });

  it('raises an error for enlargement, or skips it when asked', async () => {
    await assert.rejects(
      async () => run(await vinylFile(hero), { [hero]: { width: 1000 } }),
      { name: 'PluginError', message: /enlargement is detected/ });
    const files = await run(await vinylFile(hero), { [hero]: [{ width: 1000, skipOnEnlargement: true }, { width: 40 }] });
    assert.equal(files.length, 1);
  });

  it('raises an error for input and output formats it cannot handle', async () => {
    await assert.rejects(async () => run(await vinylFile('sample.svg'), { 'sample.svg': { width: 40 } }), /Can't resize \.svg/);
    await assert.rejects(async () => run(await vinylFile(hero), { [hero]: { width: 40, format: 'tiff' } }), /Unsupported output format "tiff"/);
  });

  it('rejects unsupported options up front', () => {
    const create = unit => () => responsive({ responsiveConfig: { [hero]: unit } });
    assert.throws(create({ width: 40, blur: 2, crop: 'center' }), /unsupported options: blur, crop/);
    assert.throws(create({ width: 40, kernel: 'nearest' }), /unsupported kernel: nearest/);
    assert.throws(() => responsive({ responsiveConfig: [{ width: 40 }] }), /need a name/);
    assert.doesNotThrow(create({ width: 40, blur: false }));
  });
});

describe('production dependencies', () => {
  it('contain no native binaries or install scripts', async () => {
    const lock = JSON.parse(await fs.readFile(path.join(FIXTURES, '../../../package-lock.json'), 'utf8'));
    const native = Object.entries(lock.packages)
      .filter(([name, info]) => name && !info.dev && !info.devOptional && !info.peer && (info.os || info.cpu || info.hasInstallScript))
      .map(([name]) => name);
    assert.deepEqual(native, []);
  });
});
