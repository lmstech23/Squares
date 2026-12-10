import { NextResponse } from 'next/server'
import { isPubliclyVisible } from '@/domain/eventStatus'
import { prisma } from '@/lib/prisma'
import { currentOrganizer } from '@/lib/currentOrganizer'
import { hashDraftToken } from '@/domain/draftToken'
import { draftTokenFrom } from '@/lib/events/draftSession'
import { flyerStore, storagePathIsSafe } from '@/lib/flyer/storage'

/**
 * GET /f/<flyerId> - the one permanent address a flyer ever has. M1a slice D1
 * (the approved plan 1, 12.72, approved as a whole in 12.81).
 *
 * THE ADDRESS IS PERMANENT AND THE ANSWER IS NOT. Daali decides per request:
 *
 *   - the owner, always, published or not;
 *   - a draft's anonymous owner, by the draft cookie;
 *   - everyone, once the event is published;
 *   - anyone else: 404.
 *
 * A PERMANENT ADDRESS RATHER THAN A SIGNED URL, because the address is STORED
 * on the record as `coverImageUrl`. A signed URL expires, and an expiring
 * string written into a row quietly rots into a broken image on a published
 * page. Authorising per request costs one query and never expires.
 *
 * 404, NOT 403, FOR A STRANGER. A 403 confirms that a flyer exists at that
 * address, which hands an enumerator exactly the signal the private design
 * exists to deny. The two cases are deliberately indistinguishable from
 * outside.
 *
 * THE PUBLISHED FLAG IS THE ACCESS SWITCH. Nothing is copied or re-addressed at
 * publish time, and unpublishing re-locks by the same rule, because the rule is
 * evaluated here rather than baked into a URL when the event went live.
 *
 * AN UNGUESSABLE ADDRESS IS NOT ACCESS PROTECTION, which is why this route
 * exists at all. The id is random, and that is a nicety; the authorisation
 * below is the control.
 */

export const runtime = 'nodejs'

/** What `coverStoragePath` is, for the three places that can hold a flyer. */
type FlyerRow = { storagePath: string; published: boolean; ownerUserId: string | null; anonTokenHash: string | null }

async function findFlyer(flyerId: string): Promise<FlyerRow | null> {
  // An event first: a published event is the case that must stay fast and is
  // also the only one that can answer a stranger.
  const event = await prisma.daaliEvent.findFirst({
    where: { coverFlyerId: flyerId },
    select: { coverStoragePath: true, status: true, organizerUserId: true },
  })
  if (event?.coverStoragePath) {
    return {
      storagePath: event.coverStoragePath,
      // The lifecycle's own allowlist (rule [R1]): a published, closed or
      // cancelled event keeps its public page, so its flyer stays public too
      // (T1 - the cancellation email shows it). A draft event never.
      published: isPubliclyVisible(event.status),
      ownerUserId: event.organizerUserId,
      anonTokenHash: null,
    }
  }

  const draft = await prisma.daaliEventDraft.findFirst({
    where: { coverFlyerId: flyerId },
    select: { coverStoragePath: true, ownerUserId: true, anonTokenHash: true },
  })
  if (draft?.coverStoragePath) {
    return {
      storagePath: draft.coverStoragePath,
      // A DRAFT IS NEVER PUBLIC. There is no draft state that makes a flyer
      // readable by a stranger.
      published: false,
      ownerUserId: draft.ownerUserId,
      anonTokenHash: draft.anonTokenHash,
    }
  }

  return null
}

/** One answer for every refusal, so none of them is distinguishable. */
function notFound() {
  return new NextResponse(null, { status: 404 })
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ flyerId: string }> },
) {
  const { flyerId } = await params
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(flyerId)) return notFound()

  const flyer = await findFlyer(flyerId)
  if (!flyer || !storagePathIsSafe(flyer.storagePath)) return notFound()

  // THE AUTHORISATION, in one expression, so there is one place to read it.
  let allowed = flyer.published
  if (!allowed) {
    const organizer = await currentOrganizer()
    if (flyer.ownerUserId && organizer?.userId === flyer.ownerUserId) {
      allowed = true
    } else if (flyer.anonTokenHash) {
      const token = draftTokenFrom(req)
      allowed = Boolean(token) && hashDraftToken(token as string) === flyer.anonTokenHash
    }
  }
  if (!allowed) return notFound()

  const bytes = await flyerStore().get(flyer.storagePath)
  if (!bytes) return notFound()

  const extension = flyer.storagePath.split('.').pop()
  const type =
    extension === 'png' ? 'image/png' : extension === 'webp' ? 'image/webp' : 'image/jpeg'

  /**
   * THE CACHE HEADER IS THE WHOLE COST TO SLICE C, as the approved plan says.
   *
   * A private flyer must never be cached by a shared cache: the answer depends
   * on who asked, and a CDN that stored one visitor's copy would serve it to
   * the next. `private` plus `no-store` is the conservative pair.
   *
   * A published flyer is the same bytes for everyone, so it may be cached
   * publicly - and that is the one branch Slice E1 inherits.
   */
  const cacheControl = flyer.published
    ? 'public, max-age=3600, stale-while-revalidate=86400'
    : 'private, no-store'

  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      'content-type': type,
      'content-length': String(bytes.byteLength),
      'cache-control': cacheControl,
      // The bytes are an image and nothing else. Daali chose the type from the
      // stored extension, which it wrote itself, but a browser that sniffs is
      // still a browser that can be talked into running something.
      'x-content-type-options': 'nosniff',
    },
  })
}
