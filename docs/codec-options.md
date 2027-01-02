# Codec options

Every setting you can pass to the encoders, with defaults, ranges and links to the source.

| Settings key | Used by | Package | Encoder |
|--------------|---------|---------|---------|
| [`mozjpegOptions`](#mozjpegoptions) | `optimize.jpeg` | [@jsquash/jpeg](https://github.com/jamsinclair/jSquash/tree/main/packages/jpeg) | MozJPEG 3.3.1 |
| [`oxipngOptions`](#oxipngoptions) | `optimize.png` | [@jsquash/oxipng](https://github.com/jamsinclair/jSquash/tree/main/packages/oxipng) | OxiPNG 10.2.1 |
| [`webpOptions`](#webpoptions) | `optimize.webp`, `transform.toWebp` | [@jsquash/webp](https://github.com/jamsinclair/jSquash/tree/main/packages/webp) | libwebp 1.6.0 |
| [`avifOptions`](#avifoptions) | `optimize.avif`, `transform.toAvif` | [@jsquash/avif](https://github.com/jamsinclair/jSquash/tree/main/packages/avif) | libavif 1.0.1 |
| [`jxlOptions`](#jxloptions) | `optimize.jxl`, `transform.toJxl` | [@jsquash/jxl](https://github.com/jamsinclair/jSquash/tree/main/packages/jxl) | libjxl 0.13.0 |
| [`svgoOptions`](#svgooptions) | `optimize.svg` | [svgtidy](https://github.com/honkinglin/svgtidy) | svgtidy 0.4 |

```js
const settings = {
  prod: true, // the optimizers do nothing without this
  threads: 4, // optional, for avif, jxl and png
  mozjpegOptions: { quality: 80 },
  oxipngOptions: { level: 3 },
  webpOptions: { quality: 80, method: 6 },
  avifOptions: { quality: 60, speed: 4 },
  jxlOptions: { quality: 80, effort: 8 }
};
```

Set only what you want to change. Everything else uses the defaults below. `responsive` doesn't read these keys: its quality is set [per variant](./responsive.md#options).

## Before you start

- **Optimizing JPEG, WebP, AVIF or JXL is lossy by default.** The image is decoded and encoded again, so each pass loses a little quality. Run the optimizers on your originals, not on their output. PNG is lossless.
- **Files can get larger.** The new file always replaces the old one. A JPEG already saved at quality 20 grows when it's encoded again at the default of 75. The log line shows the change, and a negative percentage means the file grew.
- **Quality numbers don't match between formats.** 80 means something different in each encoder. Compare the results by eye.
- **Misspelled options are ignored**, without a warning. The exception is `svgoOptions`, where they are errors.
- **Don't pass `undefined` or `null`.** They replace the default instead of using it. `mozjpegOptions: { quality: undefined }` encodes at quality 0. Leave the key out instead.
- **Metadata isn't kept.** Rotation is applied to the pixels, but EXIF data and color profiles are dropped.

## `mozjpegOptions`

Most projects only need `quality`.

| Option | Default | Values | What it does |
|--------|---------|--------|--------------|
| `quality` | `75` | 0 to 100 | Higher looks better and is larger. |
| `progressive` | `true` | boolean | Loads in stages, and is usually smaller. |
| `baseline` | `false` | boolean | Writes a baseline JPEG for very old decoders. Turns `progressive` off. |
| `auto_subsample` | `true` | boolean | Picks the color resolution from `quality`: full (4:4:4) from 90, 4:2:2 from 80, and 4:2:0 below that. |
| `chroma_subsample` | `2` | 1 to 4 | Color resolution when `auto_subsample` is `false`. `1` is full, which keeps colored text and edges sharp. `2` is 4:2:0. |
| `separate_chroma_quality` | `false` | boolean | Use `chroma_quality` for color, and `quality` for brightness only. |
| `chroma_quality` | `75` | 0 to 100 | Color quality. Needs `separate_chroma_quality: true`. |
| `color_space` | `3` | 1, 2, 3 | `1` grayscale, `2` RGB, `3` YCbCr. RGB files are much larger. |
| `quant_table` | `3` | 0 to 8 | How detail is traded for size. See [the tables](#quantization-tables). |
| `smoothing` | `0` | 0 to 100 | Blurs fine noise before encoding. 10 to 50 helps with dithered images. |
| `optimize_coding` | `true` | boolean | Smaller files, with no change to the image. Always on for progressive files. |
| `trellis_loops` | `1` | 1 and up | More passes. Slower, for a very small gain. |
| `trellis_multipass` | `false` | boolean | Consider several scans during trellis quantization. |
| `trellis_opt_zero` | `false` | boolean | Optimize runs of empty blocks. Needs `trellis_multipass: true`. |
| `trellis_opt_table` | `false` | boolean | Optimize the quantization table during trellis quantization. |
| `arithmetic` | `false` | `false` | Not included in the WASM build. `true` fails with `Program terminated with exit(1)`. |

### Quantization tables

| Value | Table |
|-------|-------|
| 0 | JPEG Annex K, the standard table |
| 1 | Flat |
| 2 | Tuned for MS-SSIM on the Kodak image set |
| 3 | ImageMagick table by N. Robidoux |
| 4 | Tuned for PSNR-HVS on the Kodak image set |
| 5 | Klein, Silverstein and Carney |
| 6 | Watson, Taylor and Borthwick |
| 7 | Ahumada, Watson and Peterson |
| 8 | Peterson, Ahumada and Watson |

**Source:** [defaults](https://github.com/jamsinclair/jSquash/blob/main/packages/jpeg/meta.ts) · [how jSquash applies them](https://github.com/jamsinclair/jSquash/blob/main/packages/jpeg/codec/enc/mozjpeg_enc.cpp) · [MozJPEG options](https://github.com/mozilla/mozjpeg/blob/v3.3.1/README-mozilla.txt) · [cjpeg manual](https://github.com/mozilla/mozjpeg/blob/v3.3.1/cjpeg.1)

## `oxipngOptions`

Lossless: pixels don't change, except that 16-bit PNGs are saved as 8-bit. There is no `quality` option.

| Option | Default | Values | What it does |
|--------|---------|--------|--------------|
| `level` | `2` | 0 to 6 | Higher is smaller and slower. jSquash doesn't recommend going above 4. Values over 6 act like 6. |
| `interlace` | `false` | boolean | Loads in stages. Makes files larger. |
| `optimiseAlpha` | `false` | boolean | Lets the encoder change the hidden color of fully transparent pixels to save space. Note the British spelling. |

**Source:** [defaults](https://github.com/jamsinclair/jSquash/blob/main/packages/oxipng/meta.ts) · [how jSquash applies them](https://github.com/jamsinclair/jSquash/blob/main/packages/oxipng/codec/src/lib.rs) · [OxiPNG](https://github.com/oxipng/oxipng/tree/v10.2.1)

## `webpOptions`

libwebp uses `0` and `1` for on and off. `true` and `false` work too. Values out of range fail with `Encoding error.`

### Common

| Option | Default | Values | What it does |
|--------|---------|--------|--------------|
| `quality` | `75` | 0 to 100 | Higher looks better and is larger. With `lossless`, it sets the effort instead: 100 is slowest and smallest. |
| `method` | `4` | 0 to 6 | Higher is slower, and smaller or better. |
| `lossless` | `0` | 0, 1 | Keep every pixel. Suits logos and screenshots. |
| `near_lossless` | `100` | 0 to 100 | Small pixel changes that shrink lossless files. Lower changes more, and 100 is off. Needs `lossless: 1`. |
| `alpha_quality` | `100` | 0 to 100 | Quality of transparency. 100 is lossless. |
| `exact` | `0` | 0, 1 | Keep the hidden color of fully transparent pixels. |
| `use_sharp_yuv` | `0` | 0, 1 | Slower color conversion that keeps colored edges sharper. |

### Target a size or quality

These need `pass` above 1. With the default of 1, `target_size` has almost no effect.

| Option | Default | Values | What it does |
|--------|---------|--------|--------------|
| `target_size` | `0` | bytes | Aim for this file size. 0 is off. |
| `target_PSNR` | `0` | dB | Aim for this quality, instead of `target_size`. 0 is off. |
| `pass` | `1` | 1 to 10 | Number of attempts at the target. 6 is a good start. |
| `qmin` | `0` | 0 to 100 | Lowest quality allowed. |
| `qmax` | `100` | 0 to 100 | Highest quality allowed. Must not be below `qmin`. |

### Fine tuning

| Option | Default | Values | What it does |
|--------|---------|--------|--------------|
| `sns_strength` | `50` | 0 to 100 | Spatial noise shaping: moves bits to where they are easier to see. 0 is off. |
| `filter_strength` | `60` | 0 to 100 | Smooths block edges. 0 is off. |
| `filter_sharpness` | `0` | 0 to 7 | 7 is the least sharp. |
| `filter_type` | `1` | 0, 1 | `0` simple, `1` strong. |
| `autofilter` | `0` | 0, 1 | Choose the filter strength automatically. |
| `segments` | `4` | 1 to 4 | Most regions that can have their own settings. |
| `preprocessing` | `0` | 0, 1, 2 | `0` none, `1` segment smoothing, `2` dithering. |
| `partitions` | `0` | 0 to 3 | Number of token partitions, as a power of 2. |
| `partition_limit` | `0` | 0 to 100 | Quality to give up to fit a 512 KB format limit. Only matters for very large images. |
| `alpha_compression` | `1` | 0, 1 | Compress transparency. |
| `alpha_filtering` | `1` | 0, 1, 2 | `0` none, `1` fast, `2` best. |
| `emulate_jpeg_size` | `0` | 0, 1 | Aim for the size a JPEG would have at the same `quality`. |

### Leave these alone

They exist in libwebp but don't help here.

| Option | Default | Values | What it does |
|--------|---------|--------|--------------|
| `image_hint` | `0` | 0 to 3 | Hint about the content, for lossless only. |
| `low_memory` | `0` | 0, 1 | Less memory, more CPU. |
| `thread_level` | `0` | 0, 1 | No effect: this build has one thread. |
| `show_compressed` | `0` | 0, 1 | For debugging the encoder. |
| `use_delta_palette` | `0` | 0 | Reserved by libwebp. |

**Source:** [defaults](https://github.com/jamsinclair/jSquash/blob/main/packages/webp/meta.ts) · [how jSquash applies them](https://github.com/jamsinclair/jSquash/blob/main/packages/webp/codec/enc/webp_enc.cpp) · [libwebp `WebPConfig`](https://github.com/webmproject/libwebp/blob/v1.6.0/src/webp/encode.h)

## `avifOptions`

| Option | Default | Values | What it does |
|--------|---------|--------|--------------|
| `quality` | `50` | 0 to 100 | Higher looks better and is larger. 100 is not lossless on its own. Use `lossless`. |
| `speed` | `6` | 0 to 10 | Higher is faster and larger. 0 is very slow: over 30 times slower than 6 in our test. |
| `lossless` | `false` | boolean | Keep every pixel. Ignores `quality`, `qualityAlpha` and `subsample`. |
| `qualityAlpha` | `-1` | -1 to 100 | Quality of transparency. -1 uses `quality`. |
| `subsample` | `1` | 0 to 3 | Color resolution: `0` grayscale, `1` 4:2:0, `2` 4:2:2, `3` 4:4:4. Use `3` to keep colored text and edges sharp. |
| `enableSharpYUV` | `false` | boolean | Slower color conversion that keeps colored edges sharper with `subsample: 1`. |
| `chromaDeltaQ` | `false` | boolean | Compress color more. |
| `sharpness` | `0` | 0 to 7 | Higher keeps edges sharper by filtering less. Over 7 fails. |
| `denoiseLevel` | `0` | 0 to 50 | Remove grain, and add similar grain back when the image is shown. Suits noisy photos. |
| `tileColsLog2` | `0` | 0 to 6 | Split the image into columns, as a power of 2. Tiles can speed up large images when `threads` is set, and make files slightly larger. |
| `tileRowsLog2` | `0` | 0 to 6 | The same, for rows. |
| `tune` | `0` | 0, 1, 2 | `0` auto, `1` PSNR, `2` SSIM. All three gave identical files in our tests. |
| `bitDepth` | `8` | `8` | jSquash supports 10 and 12, but this library decodes to 8-bit, so they fail. |

**Source:** [defaults](https://github.com/jamsinclair/jSquash/blob/main/packages/avif/meta.ts) · [how jSquash applies them](https://github.com/jamsinclair/jSquash/blob/main/packages/avif/codec/enc/avif_enc.cpp) · [libavif `avifEncoder`](https://github.com/AOMediaCodec/libavif/blob/v1.0.1/include/avif/avif.h)

## `jxlOptions`

Values out of range fail with `Encoding error.` Transparency is always lossless.

| Option | Default | Values | What it does |
|--------|---------|--------|--------------|
| `quality` | `75` | 0 to 100 | Higher looks better and is larger. 100 is lossless. libjxl recommends about 68 to 96. |
| `effort` | `7` | 1 to 10 | Higher is slower and usually smaller. |
| `lossless` | `false` | boolean | Keep every pixel. The same as `quality: 100`. |
| `progressive` | `false` | boolean | Loads in stages. |
| `decodingSpeedTier` | `0` | 0 to 4 | Higher is faster to display, and larger or lower quality. |
| `epf` | `-1` | -1 to 3 | Edge-preserving filter strength. -1 lets the encoder choose, and 0 is off. |
| `photonNoiseIso` | `0` | 0 and up | Adds film-like grain. 100 is subtle and 3200 is heavy. |
| `lossyModular` | `false` | boolean | Use the lossless-style encoder for lossy images. Can suit graphics better than photos. |
| `lossyPalette` | `false` | boolean | Reduce the image to a palette, for graphics with few colors. Makes photos much larger. |

1.x used an older libjxl, so the same settings give different files in 2.x. See [Upgrading from 1.x](./getting-started.md#upgrading-from-1x).

**Source:** [defaults](https://github.com/jamsinclair/jSquash/blob/main/packages/jxl/meta.ts) · [how jSquash applies them](https://github.com/jamsinclair/jSquash/blob/main/packages/jxl/codec/enc/jxl_enc.cpp) · [libjxl frame settings](https://github.com/libjxl/libjxl/blob/v0.13.0/lib/include/jxl/encode.h)

## `svgoOptions`

Options for svgtidy. The name is from svgo, which earlier versions used, and svgo-style options still work:

```js
svgoOptions: {
  plugins: [
    { name: 'preset-default', params: { overrides: { cleanupIds: false } } },
    'removeDimensions'
  ]
}
```

This is the same in svgtidy's own style:

```js
svgoOptions: {
  disable: ['cleanupIds'],
  enable: ['removeDimensions']
}
```

- Setting `plugins` replaces the default list, so include `preset-default` unless you want only your own plugins.
- Turn `cleanupIds` off if your CSS or scripts refer to ids in the SVG.
- `<title>` and `<script>` elements are kept, unlike svgtidy's own default. To remove them, add `removeTitle` or `removeScriptElement` to `enable` or `plugins`.
- Invalid SVG is a stream error. Set `strict: false` to pass it through unchanged instead.
- Unknown or unsupported options are also errors. Custom plugins, a `prefixIds` function, `removeAttributesBySelector`, `datauri`, and `js2svg` settings other than `pretty` don't work. `path` is ignored.
- Config files, such as `svgo.config.mjs`, are not read.

**Source:** [options](https://github.com/honkinglin/svgtidy#configuration) · [plugins](https://github.com/honkinglin/svgtidy/blob/main/docs/plugins.md) · [coming from svgo](https://github.com/honkinglin/svgtidy/blob/main/docs/migrating-from-svgo.md)

## Lossless in every format

| Format | Setting |
|--------|---------|
| JPEG | Not available |
| PNG | Always lossless |
| WebP | `webpOptions: { lossless: 1 }` |
| AVIF | `avifOptions: { lossless: true }` |
| JXL | `jxlOptions: { lossless: true }` |

## Check the installed version

The jSquash links go to its `main` branch, which can be newer than what you have. The defaults for your version are in `node_modules/@jsquash/<name>/meta.js`.
