import { test } from 'node:test'
import assert from 'node:assert/strict'
import { paletteFromPixels, isPalette } from './palette'

/** A w*h RGB image: `fill` everywhere, `block` over the first `share` of pixels. */
function image(fill: number[], block: number[] | null, share: number, n = 64 * 64): Uint8Array {
  const out = new Uint8Array(n * 3)
  for (let i = 0; i < n; i++) out.set(block && i < n * share ? block : fill, i * 3)
  return out
}

const hue = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return { r, g, b }
}

test('a dark flyer with an orange sunset: dark, and the orange leads the glow', () => {
  const p = paletteFromPixels(image([12, 10, 18], [232, 120, 40], 0.25), 3)!
  assert.equal(p.dark, true)
  const c = hue(p.colors[0])
  assert.ok(c.r > 200 && c.g > 90 && c.g < 150 && c.b < 70, p.colors[0])
})

test('a light flyer with a blue band: light, and the blue leads the glow', () => {
  const p = paletteFromPixels(image([250, 249, 246], [30, 80, 220], 0.2), 3)!
  assert.equal(p.dark, false)
  const c = hue(p.colors[0])
  assert.ok(c.b > 200 && c.r < 60, p.colors[0])
})

test('colour outweighs a larger grey area', () => {
  const p = paletteFromPixels(image([128, 128, 128], [200, 30, 90], 0.15), 3)!
  const c = hue(p.colors[0])
  assert.ok(c.r > 180 && c.g < 60, `magenta first, got ${p.colors[0]}`)
})

test('up to three colours, each visibly different', () => {
  const n = 60 * 60
  const data = new Uint8Array(n * 3)
  const bands = [[230, 60, 40], [40, 160, 90], [60, 70, 210], [20, 20, 20]]
  for (let i = 0; i < n; i++) data.set(bands[Math.floor((i / n) * 4)], i * 3)
  const p = paletteFromPixels(data, 3)!
  assert.equal(p.colors.length, 3)
  assert.ok(isPalette(p))
})

test('an all black-and-white flyer still gets a colour, never nothing', () => {
  const p = paletteFromPixels(image([0, 0, 0], [255, 255, 255], 0.3), 3)!
  assert.ok(p.colors.length >= 1)
  assert.equal(p.dark, true)
})

test('transparent pixels are not part of the picture', () => {
  const n = 32 * 32
  const data = new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) data.set(i < n / 2 ? [250, 250, 250, 0] : [20, 30, 160, 255], i * 4)
  const p = paletteFromPixels(data, 4)!
  assert.equal(p.dark, true, 'only the opaque blue half counts')
})

test('nothing to read is null', () => {
  assert.equal(paletteFromPixels(new Uint8Array(0), 3), null)
})

test('a stored palette is checked before use', () => {
  assert.equal(isPalette({ colors: ['#aabbcc'], dark: false }), true)
  assert.equal(isPalette({ colors: [], dark: false }), false)
  assert.equal(isPalette({ colors: ['red'], dark: false }), false)
  assert.equal(isPalette({ colors: ['#aabbcc'] }), false)
})

test('a small bright accent leads over a large near-black area (a sunset on a night sky)', () => {
  const n = 64 * 64
  const data = new Uint8Array(n * 3)
  for (let i = 0; i < n; i++) data.set(i < n * 0.06 ? [243, 155, 58] : i < n * 0.4 ? [42, 18, 42] : [8, 6, 10], i * 3)
  const p = paletteFromPixels(data, 3)!
  assert.equal(p.colors[0], '#f39b3a')
  assert.equal(p.dark, true)
})
