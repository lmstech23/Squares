import { publishEvent } from '@/commands/events'
import { publishSeries } from '@/commands/events/publishSeries'
import { eventRepeats } from '@/db/eventSeries'
import { humanOrganizerActor } from '@/lib/commands/organizerActor'
import { toResponse, unauthenticated, idempotencyKeyFrom } from '@/lib/httpResult'
import { fail } from '@/lib/commands/types'
import { prisma } from '@/lib/prisma'
import { pageColorProblems } from '@/lib/events/pageColors'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await humanOrganizerActor()
  if (!actor) return unauthenticated()

  // The page address is chosen on the Publish step and is REQUIRED (12.11,
  // R-3). A missing body is not treated as "no address wanted": it falls
  // through to the command, which refuses it like any other invalid address,
  // so there is one rule for this and it lives in the domain.
  let displayPath = ''
  try {
    const body = (await req.json()) as { displayPath?: unknown }
    if (typeof body?.displayPath === 'string') displayPath = body.displayPath
  } catch {
    // no body, or not JSON — handled above
  }

  const { id } = await params
  // R1: a repeating event publishes as a series. Every other event - every
  // event before R1, and "Does not repeat" - goes to publishEvent exactly as
  // before. The choice is read from what is stored, not from the request.
  if (await eventRepeats(id)) {
    const series = await publishSeries(
      { eventId: id, displayPath },
      { actor, idempotencyKey: idempotencyKeyFrom(req) },
    )
    return toResponse(series)
  }
  // READABLE COLOURS (R2, scope 5.3 and its appendix): Publish is refused
  // until "Choose your own" colours read, with the words shown under them.
  // Checked here, before publishEvent, which stays byte-identical. The three
  // sets are Daali's own and always pass.
  const style = await prisma.daaliEvent.findUnique({
    where: { id },
    select: { pageTheme: true, pageCustomColor: true, pageBackgroundColor: true, pageBoxColor: true, pageTextColor: true },
  })
  const unreadable = style ? pageColorProblems(style) : []
  if (unreadable.length) return toResponse(fail('VALIDATION_FAILED', unreadable[0].message, unreadable))

  const result = await publishEvent(
    { eventId: id, displayPath },
    { actor, idempotencyKey: idempotencyKeyFrom(req) },
  )
  return toResponse(result)
}
