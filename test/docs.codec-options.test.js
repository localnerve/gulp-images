/**
 * Keeps docs/codec-options.md in step with the installed codecs.
 *
 * Copyright (c) 2026 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { defaultOptions as avif } from '@jsquash/avif/meta.js';
import { defaultOptions as jpeg } from '@jsquash/jpeg/meta.js';
import { defaultOptions as jxl } from '@jsquash/jxl/meta.js';
import { defaultOptions as oxipng } from '@jsquash/oxipng/meta.js';
import { defaultOptions as webp } from '@jsquash/webp/meta.js';

const doc = await fs.readFile(new URL('../docs/codec-options.md', import.meta.url), 'utf8');

/** Read option names and defaults from the tables under a settings key */
function documented(key) {
  const section = doc.split(/^## /m).find(text => text.startsWith(`\`${key}\``));
  const rows = section.matchAll(/^\| `(\w+)` \| `([^`]+)` \|/gm);
  return Object.fromEntries([...rows].map(([, name, value]) => [name, JSON.parse(value)]));
}

describe('docs/codec-options.md', () => {
  const codecs = {
    mozjpegOptions: jpeg, oxipngOptions: oxipng, webpOptions: webp, avifOptions: avif, jxlOptions: jxl
  };
  for (const [key, defaults] of Object.entries(codecs)) {
    it(`lists every ${key} option with its default`, () => {
      assert.deepEqual(documented(key), defaults);
    });
  }
});
