/**
 * What Daali will accept as a flyer - M1a slice D1 (addendum 12.8, 12.75,
 * 12.78).
 *
 * THE EXTENSION IS ADVISORY. THE BYTES DECIDE. 12.75 approved `.jfif` "subject
 * to validation of the actual file content", and 12.78 settled the set: JPG,
 * JPEG, PNG, `.jfif` and STATIC WebP, all by content, up to 10 MB. So a JPEG
 * called `.png` is accepted and a PDF called `.jfif` is refused, and the
 * filename is never consulted for either answer. Eight of the 28 test flyers
 * are `.jfif`, and all eight are JPEG inside.
 *
 * ANIMATED WebP IS REFUSED (12.78). The test is structural and runs BEFORE
 * anything decodes: see `webpAnimation` below.
 *
 * NO DEPENDENCY IS USED HERE. Every answer comes from the leading bytes of the
 * file, which is also the right order of operations - validating before handing
 * bytes to a decoder is what keeps a malformed upload from reaching one at all.
 * `sharp` is for downsampling an image already accepted, not for deciding
 * whether to accept it.
 */

/** 12.8: ten megabytes, on the uploaded file. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

/** What Daali stores and what it tells the reader a flyer is. */
export type FlyerFormat = 'image/jpeg' | 'image/png' | 'image/webp'

export const FORMAT_EXTENSION: Record<FlyerFormat, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export type FileRejection =
  /** Not one of the accepted formats, whatever it is called. */
  | { kind: 'WRONG_TYPE' }
  /** Over 10 MB. */
  | { kind: 'TOO_LARGE'; bytes: number }
  /** A WebP that animates (12.78). */
  | { kind: 'ANIMATED' }
  /** The right format, but the header does not parse. */
  | { kind: 'UNREADABLE' }

export type FileCheck =
  | { ok: true; format: FlyerFormat; width: number; height: number }
  | { ok: false; rejection: FileRejection }

// --- signatures -------------------------------------------------------------

const JPEG = [0xff, 0xd8, 0xff]
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

function startsWith(b: Uint8Array, sig: number[], at = 0): boolean {
  if (b.length < at + sig.length) return false
  for (let i = 0; i < sig.length; i++) if (b[at + i] !== sig[i]) return false
  return true
}

function ascii(b: Uint8Array, at: number, len: number): string {
  if (b.length < at + len) return ''
  let s = ''
  for (let i = 0; i < len; i++) s += String.fromCharCode(b[at + i])
  return s
}

/**
 * Which format these bytes actually are, or null.
 *
 * WebP is the three-part test the container specification describes: `RIFF` at
 * 0, `WEBP` at 8. The size field between them is not checked against the real
 * length, because a truncated upload should fail as UNREADABLE when its header
 * is parsed rather than be mistaken for a different format here.
 */
export function detectFormat(bytes: Uint8Array): FlyerFormat | null {
  if (startsWith(bytes, JPEG)) return 'image/jpeg'
  if (startsWith(bytes, PNG)) return 'image/png'
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'image/webp'
  return null
}

// --- animation --------------------------------------------------------------

/**
 * Does this WebP animate? Two INDEPENDENT signals, and either one is enough to
 * refuse.
 *
 * WHY TWO. The specification gives the flag as a bit in the `VP8X` chunk's
 * flag byte and prints the layout `|Rsv|I|L|E|X|A|R|`, with bit numbering
 * starting at the most significant bit - but it states no numeric byte offset
 * and no numeric bit index. Byte 20 (12 for the file header + 8 for the chunk
 * header) and mask 0x02 follow from the diagram, and arithmetic on a diagram is
 * exactly the kind of thing that is wrong by one and still passes a happy-path
 * test. So the flag is one signal and the presence of an `ANIM` chunk is the
 * other, which the specification requires: `ANIM` "MUST appear if the Animation
 * flag in the 'VP8X' Chunk is set". A file either signal calls animated is
 * refused.
 *
 * A `VP8 ` or `VP8L` file CANNOT animate: those are the simple formats, and
 * `ANIM`/`ANMF` exist only in the extended one. So the common case is answered
 * by reading four bytes.
 */
export function webpAnimation(bytes: Uint8Array): {
  animated: boolean
  /** Which signals fired. Kept so a test can prove both are live. */
  signals: { flag: boolean; animChunk: boolean }
} {
  const firstChunk = ascii(bytes, 12, 4)

  // The simple formats, by construction not animated.
  if (firstChunk === 'VP8 ' || firstChunk === 'VP8L') {
    return { animated: false, signals: { flag: false, animChunk: false } }
  }

  // Signal 1: the Animation bit of the VP8X flag byte.
  const flag = firstChunk === 'VP8X' && bytes.length > 20 ? (bytes[20] & 0x02) !== 0 : false

  // Signal 2: an ANIM chunk anywhere in the chunk list. Walked properly rather
  // than searched for as a byte pattern, so the four letters appearing inside
  // image data cannot be mistaken for a chunk header.
  const animChunk = hasChunk(bytes, 'ANIM')

  return { animated: flag || animChunk, signals: { flag, animChunk } }
}

/** Walk the RIFF chunk list looking for one four-character code. */
function hasChunk(bytes: Uint8Array, fourCC: string): boolean {
  let at = 12
  // A chunk header is 8 bytes: four of code, four of little-endian size.
  while (at + 8 <= bytes.length) {
    if (ascii(bytes, at, 4) === fourCC) return true
    const size =
      bytes[at + 4] | (bytes[at + 5] << 8) | (bytes[at + 6] << 16) | (bytes[at + 7] << 24)
    if (size < 0) return false
    // Chunks are padded to an even length.
    at += 8 + size + (size % 2)
  }
  return false
}

// --- intrinsic size ---------------------------------------------------------

/**
 * The image's own pixel size, from the header alone.
 *
 * It is stored so every box on the page can be sized from it and the flyer is
 * never cropped (M3/F7), and it is read here because a header claiming an
 * absurd size should be refused before a decoder is handed the file.
 */
export function intrinsicSize(
  bytes: Uint8Array,
  format: FlyerFormat,
): { width: number; height: number } | null {
  if (format === 'image/png') return pngSize(bytes)
  if (format === 'image/jpeg') return jpegSize(bytes)
  return webpSize(bytes)
}

function be32(b: Uint8Array, at: number): number {
  return ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0
}

function pngSize(b: Uint8Array) {
  // IHDR is required to be the first chunk: 8 signature + 4 length + 4 "IHDR".
  if (b.length < 24 || ascii(b, 12, 4) !== 'IHDR') return null
  const width = be32(b, 16)
  const height = be32(b, 20)
  return width > 0 && height > 0 ? { width, height } : null
}

function jpegSize(b: Uint8Array) {
  // Walk the markers to a start-of-frame. Skipping by the declared segment
  // length is what makes this safe on a file whose payload happens to contain
  // marker-looking bytes.
  let at = 2
  while (at + 9 < b.length) {
    if (b[at] !== 0xff) {
      at++
      continue
    }
    const marker = b[at + 1]
    // Standalone markers carry no length.
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      at += 2
      continue
    }
    const len = (b[at + 2] << 8) | b[at + 3]
    if (len < 2) return null
    // SOF0..SOF15, excluding the two define-table markers that share the range.
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const height = (b[at + 5] << 8) | b[at + 6]
      const width = (b[at + 7] << 8) | b[at + 8]
      return width > 0 && height > 0 ? { width, height } : null
    }
    at += 2 + len
  }
  return null
}

function webpSize(b: Uint8Array) {
  const firstChunk = ascii(b, 12, 4)
  if (firstChunk === 'VP8X' && b.length >= 30) {
    // Canvas width and height are each 24 bits, little-endian, minus one.
    const w = (b[24] | (b[25] << 8) | (b[26] << 16)) + 1
    const h = (b[27] | (b[28] << 8) | (b[29] << 16)) + 1
    return w > 1 && h > 1 ? { width: w, height: h } : null
  }
  if (firstChunk === 'VP8 ' && b.length >= 30) {
    // Lossy: a 3-byte frame tag, a 3-byte start code, then 14-bit dimensions.
    if (!(b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a)) return null
    const w = ((b[26] | (b[27] << 8)) & 0x3fff) || 0
    const h = ((b[28] | (b[29] << 8)) & 0x3fff) || 0
    return w > 0 && h > 0 ? { width: w, height: h } : null
  }
  if (firstChunk === 'VP8L' && b.length >= 25) {
    // Lossless: a 1-byte signature then 14 bits of width and 14 of height,
    // each minus one, packed little-endian across four bytes.
    if (b[20] !== 0x2f) return null
    const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24)
    const w = (bits & 0x3fff) + 1
    const h = ((bits >>> 14) & 0x3fff) + 1
    return { width: w, height: h }
  }
  return null
}

// --- the one call the route makes -------------------------------------------

/**
 * SIZE, THEN FORMAT, THEN ANIMATION, THEN HEADER. The order is the point: the
 * cheapest refusal comes first, and nothing parses a header until the file has
 * been established as a format Daali accepts.
 */
export function checkFlyerFile(bytes: Uint8Array): FileCheck {
  if (bytes.length > MAX_UPLOAD_BYTES) {
    return { ok: false, rejection: { kind: 'TOO_LARGE', bytes: bytes.length } }
  }

  const format = detectFormat(bytes)
  if (!format) return { ok: false, rejection: { kind: 'WRONG_TYPE' } }

  if (format === 'image/webp' && webpAnimation(bytes).animated) {
    return { ok: false, rejection: { kind: 'ANIMATED' } }
  }

  const size = intrinsicSize(bytes, format)
  if (!size) return { ok: false, rejection: { kind: 'UNREADABLE' } }

  return { ok: true, format, width: size.width, height: size.height }
}
