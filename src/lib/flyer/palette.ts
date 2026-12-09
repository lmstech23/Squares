import sharp from 'sharp'
import { paletteFromPixels, type FlyerPalette } from '@/domain/flyer/palette'

/**
 * A flyer's colours from its bytes (§12.133, §12.134). The image is shrunk to
 * a thumbnail first - dominant colours do not need every pixel - and the
 * stored flyer itself is never touched. Null when the image cannot be decoded;
 * the page then falls back to the host's page colours.
 */
export async function paletteFromImage(bytes: Uint8Array): Promise<FlyerPalette | null> {
  try {
    const { data, info } = await sharp(bytes)
      .rotate()
      .resize(72, 72, { fit: 'inside' })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    return paletteFromPixels(new Uint8Array(data.buffer, data.byteOffset, data.length), info.channels)
  } catch {
    return null
  }
}
