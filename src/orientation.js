/**
 * @localnerve/gulp-images — image orientation.
 *
 * jSquash decoders return pixels as stored and ignore the rotation recorded in
 * the file. Encoders don't write it back, so without this a phone photo comes
 * out sideways. JXL needs nothing here: libjxl applies orientation itself.
 *
 * Orientations use the EXIF numbering, 1 (upright) to 8.
 *
 * Copyright (c) 2026 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * AGPL-3.0-or-later
 */

/** @param {Buffer|ArrayBuffer} buffer */
const toBuffer = buffer => Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);

/**
 * Run a parser, treating truncated or malformed metadata as upright.
 * @param {() => number} parse - Parser that may read out of bounds
 * @returns {number} An orientation from 1 to 8
 */
function orUpright(parse) {
  try {
    const orientation = parse();
    return orientation >= 1 && orientation <= 8 ? orientation : 1;
  } catch {
    return 1;
  }
}

/**
 * Read the orientation tag from an EXIF block.
 * @param {Buffer} exif - TIFF data, with or without an `Exif\0\0` prefix
 * @returns {number} The tag's value, or 1 if there is none
 */
function readExif(exif) {
  const tiff = exif.toString('latin1', 0, 4) === 'Exif' ? exif.subarray(6) : exif;
  const little = tiff.toString('latin1', 0, 2) === 'II';
  /** @param {number} at */
  const u16 = at => little ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at);
  /** @param {number} at */
  const u32 = at => little ? tiff.readUInt32LE(at) : tiff.readUInt32BE(at);

  if (u16(2) !== 42) { return 1; }
  const ifd = u32(4);
  const count = u16(ifd);
  for (let i = 0; i < count; i += 1) {
    const entry = ifd + 2 + i * 12;
    if (u16(entry) === 0x0112) { return u16(entry + 8); }
  }
  return 1;
}

/**
 * @param {Buffer|ArrayBuffer} buffer - Encoded JPEG bytes
 * @returns {number} Orientation, 1 to 8
 */
export function jpegOrientation(buffer) {
  const bytes = toBuffer(buffer);
  return orUpright(() => {
    let at = 2;
    while (bytes[at] === 0xff) {
      const marker = bytes[at + 1];
      if (marker === 0xff) { at += 1; continue; } // fill byte
      if (marker === 0xda || marker === 0xd9) { break; } // pixels start, or end of file
      const length = bytes.readUInt16BE(at + 2);
      if (marker === 0xe1 && bytes.toString('latin1', at + 4, at + 8) === 'Exif') {
        return readExif(bytes.subarray(at + 4, at + 2 + length));
      }
      at += 2 + length;
    }
    return 1;
  });
}

/**
 * @param {Buffer|ArrayBuffer} buffer - Encoded PNG bytes
 * @returns {number} Orientation, 1 to 8
 */
export function pngOrientation(buffer) {
  const bytes = toBuffer(buffer);
  return orUpright(() => {
    for (let at = 8; at + 8 <= bytes.length;) {
      const length = bytes.readUInt32BE(at);
      if (bytes.toString('latin1', at + 4, at + 8) === 'eXIf') {
        return readExif(bytes.subarray(at + 8, at + 8 + length));
      }
      at += 12 + length;
    }
    return 1;
  });
}

/**
 * @param {Buffer|ArrayBuffer} buffer - Encoded WebP bytes
 * @returns {number} Orientation, 1 to 8
 */
export function webpOrientation(buffer) {
  const bytes = toBuffer(buffer);
  return orUpright(() => {
    for (let at = 12; at + 8 <= bytes.length;) {
      const length = bytes.readUInt32LE(at + 4);
      if (bytes.toString('latin1', at, at + 4) === 'EXIF') {
        return readExif(bytes.subarray(at + 8, at + 8 + length));
      }
      at += 8 + length + (length % 2); // chunks are padded to an even size
    }
    return 1;
  });
}

/**
 * AVIF records rotation in `irot` and `imir` boxes. Its EXIF tag is ignored, as
 * the format requires.
 * @param {Buffer|ArrayBuffer} buffer - Encoded AVIF bytes
 * @returns {number} Orientation, 1 to 8
 */
export function avifOrientation(buffer) {
  const bytes = toBuffer(buffer);

  /**
   * @param {Buffer} parent - Bytes holding a list of boxes
   * @param {string} type - Four-character box type
   * @returns {Buffer|undefined} The first matching box's payload
   */
  const box = (parent, type) => {
    for (let at = 0; at + 8 <= parent.length;) {
      let size = parent.readUInt32BE(at);
      let header = 8;
      if (size === 1) {
        size = Number(parent.readBigUInt64BE(at + 8));
        header = 16;
      } else if (size === 0) {
        size = parent.length - at; // runs to the end
      }
      if (size < header) { return undefined; }
      if (parent.toString('latin1', at + 4, at + 8) === type) {
        return parent.subarray(at + header, at + size);
      }
      at += size;
    }
    return undefined;
  };

  return orUpright(() => {
    const meta = box(bytes, 'meta');
    const iprp = meta && box(meta.subarray(4), 'iprp'); // skip meta's version and flags
    const ipco = iprp && box(iprp, 'ipco');
    if (!ipco) { return 1; }
    const angle = (box(ipco, 'irot')?.[0] ?? 0) & 3; // quarter turns, anticlockwise
    const mirror = box(ipco, 'imir');
    if (!mirror) { return [1, 8, 3, 6][angle]; }
    return (mirror[0] & 1 ? [2, 7, 4, 5] : [4, 5, 2, 7])[angle];
  });
}

/**
 * Turn an image upright.
 * @param {import('./utils.js').Image} image - Decoded 8-bit image, as stored
 * @param {number} orientation - Orientation, 1 to 8
 * @returns {import('./utils.js').Image} The upright image, or the same one if it already is
 */
export function applyOrientation(image, orientation) {
  if (orientation === 1) { return image; }

  const { width, height, data } = image;
  // Move whole pixels at once. Uint32Array needs an aligned offset.
  const bytes = data.byteOffset % 4 === 0 ? data : data.slice();
  const from = new Uint32Array(bytes.buffer, bytes.byteOffset, width * height);
  const to = new Uint32Array(from.length);

  const swap = orientation >= 5; // these exchange width and height
  const outWidth = swap ? height : width;
  const outHeight = swap ? width : height;
  const last = to.length - 1;

  // Where source pixel (0, 0) lands, and how far one step right or down moves it
  const [start, right, down] = [
    [outWidth - 1, -1, outWidth],                       // 2: mirrored
    [last, -1, -outWidth],                              // 3: 180°
    [last - outWidth + 1, 1, -outWidth],                // 4: flipped
    [0, outWidth, 1],                                   // 5: transposed
    [outWidth - 1, outWidth, -1],                       // 6: 90° clockwise
    [last, -outWidth, -1],                              // 7: transversed
    [last - outWidth + 1, -outWidth, 1]                 // 8: 90° anticlockwise
  ][orientation - 2];

  for (let y = 0, i = 0; y < height; y += 1) {
    for (let x = 0, at = start + y * down; x < width; x += 1, i += 1, at += right) {
      to[at] = from[i];
    }
  }
  return new ImageData(new Uint8ClampedArray(to.buffer), outWidth, outHeight);
}
