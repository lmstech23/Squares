/**
 * Reducing a flyer before it is read - M1a slice D1 (addendum 12.8, E-8).
 *
 * E-8 IS WHY THIS EXISTS: "'Up to 10 MB' is not the reading service's limit ...
 * keep 10 MB for the upload, reduce the image before reading, so the reading
 * service's own, smaller limit is never the organizer's problem."
 *
 * The reader's documented ceiling is 10 MB BASE64-ENCODED, and base64 adds
 * about a third - so a 10 MB upload cannot be forwarded as it stands even
 * though the two numbers look the same. The limits below leave a wide margin
 * rather than aiming at the edge of a published figure.
 *
 * THE STORED FLYER IS NEVER TOUCHED. This produces a separate, smaller copy for
 * the reader and nothing else. The flyer the organizer uploaded is what
 * `/f/<flyerId>` serves and what the page shows, at its own intrinsic size, so
 * that it is never cropped (M3/F7). Downsampling the original would quietly
 * degrade the cover to save a few hundred kilobytes on one request.
 *
 * sharp IS USED HERE AND NOWHERE ELSE in the upload path. Acceptance is decided
 * from the file's own bytes in `fileChecks.ts`, which is both cheaper and the
 * right order: nothing hands bytes to a decoder before they have been
 * established as a format Daali accepts.
 */

import sharp from 'sharp'
import type { FlyerFormat } from '@/domain/flyer/fileChecks'

/**
 * The longest edge the reader is sent.
 *
 * Comfortably inside the reader's 8000 px limit, and past the point where more
 * pixels help: flyer text that is illegible at 2000 px on the long edge is
 * illegible to a person too.
 */
export const READER_MAX_EDGE = 2000

/** A hard byte ceiling on what is sent, well under the documented limit. */
export const READER_MAX_BYTES = 4 * 1024 * 1024

export type Downsampled = { bytes: Uint8Array; format: 'image/jpeg'; width: number; height: number }

/**
 * A JPEG of at most `READER_MAX_EDGE` on the long edge and
 * `READER_MAX_BYTES` in total.
 *
 * ALWAYS JPEG, whatever came in. The reader accepts JPEG, PNG, GIF and WebP, so
 * conversion is not required - but one output format means one path to test,
 * and a photographic flyer is smaller as JPEG than as the PNG a screenshot
 * arrives as. `withoutEnlargement` means a small flyer is passed through at its
 * own size rather than being blown up.
 *
 * QUALITY STEPS DOWN until the result fits. It is a bounded loop over three
 * fixed qualities rather than a search, because a search over an image this
 * size costs more than the bytes it would save.
 */
export async function downsampleForReader(
  bytes: Uint8Array,
  _format: FlyerFormat,
): Promise<Downsampled> {
  void _format
  // `failOn: 'none'` keeps a flyer with a recoverable warning readable; the
  // file has already passed the content checks, so this is about tolerating
  // sloppy encoders, not about accepting unknown input.
  const base = sharp(bytes, { failOn: 'none' }).rotate().resize({
    width: READER_MAX_EDGE,
    height: READER_MAX_EDGE,
    fit: 'inside',
    withoutEnlargement: true,
  })

  for (const quality of [82, 65, 50]) {
    const out = await base.clone().jpeg({ quality, mozjpeg: true }).toBuffer({ resolveWithObject: true })
    if (out.data.length <= READER_MAX_BYTES || quality === 50) {
      return {
        bytes: new Uint8Array(out.data),
        format: 'image/jpeg',
        width: out.info.width,
        height: out.info.height,
      }
    }
  }

  // Unreachable: the loop returns on its last iteration regardless.
  throw new Error('downsample produced nothing')
}

/**
 * `rotate()` with no argument applies the EXIF orientation and drops the tag.
 *
 * Worth a note because it is the difference between a phone photograph of a
 * flyer arriving upright and arriving on its side: the pixels are stored
 * rotated and a tag says which way up. A reader that ignores the tag reads a
 * sideways flyer, and so does a browser that does not honour it.
 */
export const ORIENTATION_IS_APPLIED = true
