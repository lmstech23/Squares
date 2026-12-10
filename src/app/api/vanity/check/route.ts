import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { checkVanityPath } from '@/domain/vanity'

/**
 * IS THIS PAGE ADDRESS AVAILABLE? - E1-1 (G-09), for the Publish step's field.
 *
 * The same rules and messages as publishing (`checkVanityPath`, then the
 * claimed-address check), so what the field says is what Publish will do.
 * NOTHING IS CLAIMED: the address is taken only when the event is published,
 * inside the publish transaction (Rev 4).
 *
 * An address already held by THIS event (it is published there) is available
 * to it.
 */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const address = url.searchParams.get('address') ?? ''
  const eventId = url.searchParams.get('eventId')

  const checked = checkVanityPath(address)
  if (!checked.ok) return NextResponse.json({ available: false, message: checked.message })

  const holder = await prisma.daaliVanityPath.findUnique({
    where: { pathKey: checked.pathKey },
    select: { daaliEventId: true },
  })
  if (holder && (!eventId || holder.daaliEventId !== eventId)) {
    return NextResponse.json({ available: false, message: 'That address is already taken. Try another.' })
  }
  return NextResponse.json({ available: true, displayPath: checked.displayPath })
}
