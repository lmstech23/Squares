import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { isPalette, type FlyerPalette } from '@/domain/flyer/palette'

/**
 * THE GUEST PAGE'S LOOK AND THE FLYER'S COLOURS - §12.133, §12.134.
 *
 * Two tables, created by migration `20261210000000_daali_m1a_page_look`, which
 * is applied to a persistent database only on Daaliyah's approval. Until then
 * the app keeps working without them: reads answer "nothing stored" (the page
 * is light, with the host's page colours) and writes are skipped. Nothing
 * existing reads these tables, so no draft or event depends on them.
 *
 * The existence check is cached once it is true, as for ticket types.
 */

type Db = Prisma.TransactionClient | typeof prisma

export type PageLook = 'LIGHT' | 'DARK'

let ready = false

export async function pageLookTablesReady(db: Db = prisma): Promise<boolean> {
  if (ready) return true
  const rows = await db.$queryRaw<{ present: boolean }[]>`
    SELECT to_regclass('public.daali_page_looks') IS NOT NULL
       AND to_regclass('public.daali_flyer_palettes') IS NOT NULL AS "present"`
  ready = rows[0]?.present === true
  return ready
}

/** Test seam: forget the cached answer. */
export function resetPageLookReadiness(): void {
  ready = false
}

const FLYER_ID = /^[a-f0-9]{32}$/

/** A flyer's stored colours, or null. */
export async function readFlyerPalette(flyerId: string | null | undefined, db: Db = prisma): Promise<FlyerPalette | null> {
  if (!flyerId || !FLYER_ID.test(flyerId)) return null
  if (!(await pageLookTablesReady(db))) return null
  const row = await db.daaliFlyerPalette.findUnique({ where: { flyerId } })
  if (!row) return null
  const p = { colors: row.colors, dark: row.dark }
  return isPalette(p) ? p : null
}

/** Keep a flyer's colours, worked out at upload. A repeat is a no-op. */
export async function saveFlyerPalette(flyerId: string, palette: FlyerPalette, db: Db = prisma): Promise<void> {
  if (!FLYER_ID.test(flyerId) || !isPalette(palette)) return
  if (!(await pageLookTablesReady(db))) return
  await db.daaliFlyerPalette.upsert({
    where: { flyerId },
    create: { flyerId, colors: palette.colors, dark: palette.dark },
    update: {},
  })
}

/** The host's own choice for a draft (or its converted event), or null - automatic. */
export async function readPageLookChoice(draftId: string, db: Db = prisma): Promise<PageLook | null> {
  if (!(await pageLookTablesReady(db))) return null
  const row = await db.daaliPageLookChoice.findUnique({ where: { draftId } })
  return row ? row.look : null
}

/**
 * Record the host's choice. Only ever called with a choice the host made in
 * the editor; Daali never writes one on its own (§12.134 item 3).
 */
export async function writePageLookChoice(draftId: string, look: PageLook, db: Db = prisma): Promise<boolean> {
  if (!(await pageLookTablesReady(db))) return false
  await db.daaliPageLookChoice.upsert({
    where: { draftId },
    create: { draftId, look },
    update: { look },
  })
  return true
}
