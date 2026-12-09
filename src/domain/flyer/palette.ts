/**
 * A flyer's own colours - §12.133, §12.134.
 *
 * The guest page's background glow is taken from the uploaded flyer, not a
 * fixed colour, and the page's starting look follows the flyer: a dark flyer
 * starts dark, a light one light. Both are worked out here, once, when the
 * flyer is uploaded (`src/lib/flyer/palette.ts` shrinks the image and hands
 * the pixels in), and stored with the flyer (`daali_flyer_palettes`).
 *
 * DOMINANT, WEIGHTED TOWARD COLOUR. Pixels are grouped into coarse colour
 * buckets; a bucket's weight is its pixel count, raised for saturated and for
 * brighter colour, so that a large grey, black or near-black area does not
 * crowd out the flyer's actual colours. Near-black and near-white are left out of the glow (they are the
 * page itself, not a colour to glow with) unless the flyer has nothing else.
 * Up to three colours, each visibly different from the ones before it.
 *
 * PURE: no image library, no I/O.
 */

export type FlyerPalette = {
  /** "#rrggbb", most dominant first; one to three. */
  colors: string[]
  /** The flyer is predominantly dark. */
  dark: boolean
}

/** Average brightness below this is a dark flyer. */
export const DARK_FLYER_BELOW = 0.42

const MAX_COLORS = 3
/** Squared RGB distance two chosen colours must exceed (about 70 apart). */
const DISTINCT = 70 * 70

type Bucket = { n: number; r: number; g: number; b: number }

export function paletteFromPixels(data: Uint8Array, channels: number): FlyerPalette | null {
  if (channels < 3 || data.length < channels) return null
  const buckets = new Map<number, Bucket>()
  let brightness = 0
  let pixels = 0

  for (let i = 0; i + 2 < data.length; i += channels) {
    // A transparent pixel is not part of the picture.
    if (channels === 4 && data[i + 3] < 128) continue
    const r = data[i], g = data[i + 1], b = data[i + 2]
    pixels++
    brightness += (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    const k = buckets.get(key)
    if (k) { k.n++; k.r += r; k.g += g; k.b += b }
    else buckets.set(key, { n: 1, r, g, b })
  }
  if (pixels === 0) return null

  const ranked = [...buckets.values()]
    .map((k) => {
      const rgb: [number, number, number] = [k.r / k.n, k.g / k.n, k.b / k.n]
      const max = Math.max(...rgb) / 255
      const min = Math.min(...rgb) / 255
      const saturation = max === 0 ? 0 : (max - min) / max
      const extreme = max < 0.1 || min > 0.92
      // Colour counts for more than grey, and a colour bright enough to glow
      // for more than a shadow of one: a near-black sky does not lead a glow
      // over the sunset in it.
      return { rgb, n: k.n, weight: k.n * (0.15 + saturation * saturation * 3) * (0.1 + max) ** 2, extreme }
    })
    .sort((a, b) => b.weight - a.weight)

  const pick = (pool: typeof ranked) => {
    const chosen: [number, number, number][] = []
    for (const c of pool) {
      if (chosen.length === MAX_COLORS) break
      // A colour must cover a meaningful share of the flyer to lead the glow.
      if (chosen.length > 0 && c.n < pixels * 0.004) continue
      if (chosen.every((d) => dist2(c.rgb, d) > DISTINCT)) chosen.push(c.rgb)
    }
    return chosen
  }

  let chosen = pick(ranked.filter((c) => !c.extreme))
  if (chosen.length === 0) chosen = pick([...ranked].sort((a, b) => b.n - a.n))

  return { colors: chosen.map(hexOf), dark: brightness / pixels < DARK_FLYER_BELOW }
}

function dist2(a: [number, number, number], b: [number, number, number]): number {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
}

function hexOf(rgb: [number, number, number]): string {
  return '#' + rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')
}

/** Valid as stored: one to four "#rrggbb". */
export function isPalette(v: unknown): v is FlyerPalette {
  if (typeof v !== 'object' || v === null) return false
  const p = v as Record<string, unknown>
  return (
    typeof p.dark === 'boolean' &&
    Array.isArray(p.colors) &&
    p.colors.length >= 1 &&
    p.colors.length <= 4 &&
    p.colors.every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/.test(c))
  )
}
