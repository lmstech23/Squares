import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_UPLOAD_BYTES,
  checkFlyerFile,
  detectFormat,
  intrinsicSize,
  webpAnimation,
} from './fileChecks'

/**
 * File acceptance - M1a slice D1 (12.8, 12.75, 12.78).
 *
 * The fixtures are built byte by byte rather than read from disk: the whole
 * claim being tested is about specific bytes at specific offsets, and a fixture
 * file would hide them behind a path.
 */

// --- builders ---------------------------------------------------------------

/** A JPEG with a real SOF0 marker, so the size parser has something to walk. */
function jpeg(width: number, height: number, { withExif = false } = {}): Uint8Array {
  const parts: number[] = [0xff, 0xd8] // SOI
  if (withExif) {
    // An APP1 segment that must be SKIPPED BY LENGTH, not scanned through.
    // Its payload deliberately contains 0xFF 0xC0, which a parser that merely
    // searched for marker bytes would read as a start-of-frame.
    const payload = [0xff, 0xc0, 0x00, 0x11, 0x08, 0x9f, 0x9f, 0x9f, 0x9f]
    const len = payload.length + 2
    parts.push(0xff, 0xe1, (len >> 8) & 0xff, len & 0xff, ...payload)
  }
  parts.push(
    0xff, 0xc0, // SOF0
    0x00, 0x11, // length 17
    0x08, // precision
    (height >> 8) & 0xff, height & 0xff,
    (width >> 8) & 0xff, width & 0xff,
    0x03, // components
    0x01, 0x11, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
  )
  return new Uint8Array(parts)
}

function png(width: number, height: number): Uint8Array {
  const b = new Uint8Array(33)
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0)
  b.set([0x00, 0x00, 0x00, 0x0d], 8) // IHDR length
  b.set([0x49, 0x48, 0x44, 0x52], 12) // "IHDR"
  const put = (at: number, n: number) => {
    b[at] = (n >>> 24) & 0xff
    b[at + 1] = (n >>> 16) & 0xff
    b[at + 2] = (n >>> 8) & 0xff
    b[at + 3] = n & 0xff
  }
  put(16, width)
  put(20, height)
  return b
}

/** RIFF/WEBP wrapper with explicit chunks, so animation can be posed exactly. */
function webp(chunks: { code: string; payload: number[] }[]): Uint8Array {
  const body: number[] = []
  for (const c of chunks) {
    const size = c.payload.length
    body.push(...[...c.code].map((ch) => ch.charCodeAt(0)))
    body.push(size & 0xff, (size >> 8) & 0xff, (size >> 16) & 0xff, (size >> 24) & 0xff)
    body.push(...c.payload)
    if (size % 2) body.push(0)
  }
  const riffSize = 4 + body.length
  const out: number[] = [
    ...[...'RIFF'].map((c) => c.charCodeAt(0)),
    riffSize & 0xff, (riffSize >> 8) & 0xff, (riffSize >> 16) & 0xff, (riffSize >> 24) & 0xff,
    ...[...'WEBP'].map((c) => c.charCodeAt(0)),
    ...body,
  ]
  return new Uint8Array(out)
}

/** A VP8X payload: the flag byte, 3 reserved, then canvas width-1/height-1. */
function vp8x(flags: number, width: number, height: number): number[] {
  const w = width - 1
  const h = height - 1
  return [
    flags, 0, 0, 0,
    w & 0xff, (w >> 8) & 0xff, (w >> 16) & 0xff,
    h & 0xff, (h >> 8) & 0xff, (h >> 16) & 0xff,
  ]
}

const vp8Lossy = (width: number, height: number): number[] => [
  0, 0, 0, // frame tag
  0x9d, 0x01, 0x2a, // start code
  width & 0xff, (width >> 8) & 0x3f,
  height & 0xff, (height >> 8) & 0x3f,
]

// --- format by content, never by name ---------------------------------------

test('a format is decided by the leading bytes, not by any filename', () => {
  assert.equal(detectFormat(jpeg(100, 50)), 'image/jpeg')
  assert.equal(detectFormat(png(100, 50)), 'image/png')
  assert.equal(detectFormat(webp([{ code: 'VP8 ', payload: vp8Lossy(100, 50) }])), 'image/webp')
})

test('a .jfif is a JPEG inside, which is why 12.75 accepts it by content', () => {
  // Eight of the 28 test flyers are named .jfif. Nothing here consults a name.
  const asJfif = jpeg(1080, 1350)
  const check = checkFlyerFile(asJfif)
  assert.ok(check.ok)
  assert.equal(check.format, 'image/jpeg')
})

test('a PDF renamed as an image is refused', () => {
  const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37])
  assert.equal(detectFormat(pdf), null)
  const check = checkFlyerFile(pdf)
  assert.ok(!check.ok)
  assert.equal(check.rejection.kind, 'WRONG_TYPE')
})

test('a WebP needs both RIFF and WEBP, not just RIFF', () => {
  // A WAV file also begins with RIFF. It must not read as a WebP.
  const wav = new Uint8Array(16)
  wav.set([...'RIFF'].map((c) => c.charCodeAt(0)), 0)
  wav.set([...'WAVE'].map((c) => c.charCodeAt(0)), 8)
  assert.equal(detectFormat(wav), null)
})

// --- animated WebP is refused (12.78) ---------------------------------------

test('a simple-format WebP cannot animate and is accepted', () => {
  const still = webp([{ code: 'VP8 ', payload: vp8Lossy(800, 1000) }])
  const anim = webpAnimation(still)
  assert.equal(anim.animated, false)
  assert.deepEqual(anim.signals, { flag: false, animChunk: false })
  assert.ok(checkFlyerFile(still).ok)
})

test('an extended WebP with no animation flag is still accepted', () => {
  const still = webp([
    { code: 'VP8X', payload: vp8x(0x10, 800, 1000) }, // alpha set, animation not
    { code: 'VP8 ', payload: vp8Lossy(800, 1000) },
  ])
  assert.equal(webpAnimation(still).animated, false)
  assert.ok(checkFlyerFile(still).ok)
})

test('the animation FLAG alone refuses the file', () => {
  const animated = webp([{ code: 'VP8X', payload: vp8x(0x02, 800, 1000) }])
  const anim = webpAnimation(animated)
  assert.equal(anim.signals.flag, true)
  assert.equal(anim.animated, true)
  const check = checkFlyerFile(animated)
  assert.ok(!check.ok)
  assert.equal(check.rejection.kind, 'ANIMATED')
})

test('an ANIM CHUNK alone refuses the file, even with the flag byte clear', () => {
  // THE SECOND SIGNAL, ON ITS OWN. The specification's byte offset for the flag
  // is derived, not stated, so this is the case that catches the derivation
  // being wrong by one: the flag reads clear and the file is still refused.
  const animated = webp([
    { code: 'VP8X', payload: vp8x(0x00, 800, 1000) },
    { code: 'ANIM', payload: [0, 0, 0, 0, 0, 0] },
    { code: 'ANMF', payload: new Array(16).fill(0) },
  ])
  const anim = webpAnimation(animated)
  assert.equal(anim.signals.flag, false, 'the flag is deliberately clear here')
  assert.equal(anim.signals.animChunk, true)
  assert.equal(anim.animated, true)
  assert.equal((checkFlyerFile(animated) as { rejection: { kind: string } }).rejection.kind, 'ANIMATED')
})

test('the letters ANIM inside image data are not mistaken for a chunk', () => {
  // The chunk list is WALKED by declared size. A payload containing "ANIM"
  // must not register, or a still flyer that happens to hold those bytes
  // would be refused.
  const payload = [...vp8Lossy(800, 1000), ...[...'ANIM'].map((c) => c.charCodeAt(0)), 0, 0, 0, 0]
  const still = webp([{ code: 'VP8 ', payload }])
  assert.equal(webpAnimation(still).signals.animChunk, false)
  assert.ok(checkFlyerFile(still).ok)
})

// --- size -------------------------------------------------------------------

test('over ten megabytes is refused before anything else is looked at', () => {
  const big = new Uint8Array(MAX_UPLOAD_BYTES + 1)
  const check = checkFlyerFile(big)
  assert.ok(!check.ok)
  // Not WRONG_TYPE: the size answer comes first, so an oversized file gets the
  // message about its size even though its bytes are not a known format.
  assert.equal(check.rejection.kind, 'TOO_LARGE')
})

test('exactly ten megabytes is allowed through to the format check', () => {
  const atLimit = new Uint8Array(MAX_UPLOAD_BYTES)
  const check = checkFlyerFile(atLimit)
  assert.ok(!check.ok)
  assert.equal(check.rejection.kind, 'WRONG_TYPE', 'the limit is inclusive')
})

// --- intrinsic dimensions ---------------------------------------------------

test('PNG dimensions come from IHDR', () => {
  assert.deepEqual(intrinsicSize(png(1080, 1350), 'image/png'), { width: 1080, height: 1350 })
})

test('JPEG dimensions come from the start-of-frame marker', () => {
  assert.deepEqual(intrinsicSize(jpeg(1200, 1600), 'image/jpeg'), { width: 1200, height: 1600 })
})

test('a JPEG segment is skipped by its length, not scanned through', () => {
  // The EXIF payload contains 0xFF 0xC0 and a bogus 0x9f9f size. Walking by
  // length reaches the real frame; searching for marker bytes would not.
  const withExif = jpeg(1200, 1600, { withExif: true })
  assert.deepEqual(intrinsicSize(withExif, 'image/jpeg'), { width: 1200, height: 1600 })
})

test('WebP dimensions come from VP8X, VP8 and VP8L alike', () => {
  const extended = webp([{ code: 'VP8X', payload: vp8x(0x10, 2048, 1024) }])
  assert.deepEqual(intrinsicSize(extended, 'image/webp'), { width: 2048, height: 1024 })

  const lossy = webp([{ code: 'VP8 ', payload: vp8Lossy(640, 480) }])
  assert.deepEqual(intrinsicSize(lossy, 'image/webp'), { width: 640, height: 480 })

  const bits = (640 - 1) | ((480 - 1) << 14)
  const lossless = webp([
    {
      code: 'VP8L',
      payload: [0x2f, bits & 0xff, (bits >> 8) & 0xff, (bits >> 16) & 0xff, (bits >> 24) & 0xff],
    },
  ])
  assert.deepEqual(intrinsicSize(lossless, 'image/webp'), { width: 640, height: 480 })
})

test('a truncated header of an accepted format is UNREADABLE, not WRONG_TYPE', () => {
  // The three signature bytes are there and nothing else is. The distinction
  // matters because the two cases have different approved messages.
  const check = checkFlyerFile(new Uint8Array([0xff, 0xd8, 0xff]))
  assert.ok(!check.ok)
  assert.equal(check.rejection.kind, 'UNREADABLE')
})

test('a zero-dimension header is refused rather than stored', () => {
  assert.equal(intrinsicSize(png(0, 100), 'image/png'), null)
})
