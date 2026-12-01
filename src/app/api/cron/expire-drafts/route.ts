import { NextResponse } from 'next/server'
import { deleteExpiredAnonymousDrafts } from '@/db/eventDrafts'

/**
 * CRON: remove expired anonymous drafts - M1a slice A2.
 *
 * WHAT IT DELETES, EXACTLY: rows in `daali_event_drafts` that still carry a
 * token hash (so they were never claimed) and whose `expiresAt` has passed.
 * Nothing else (12.42, ruling 7):
 *
 *   - CLAIMED drafts have no expiry at all and are never touched. Signed-in
 *     drafts stay until the organizer deletes them (addendum 12.5, C-7);
 *   - CONVERTED drafts belong to a real event and go only with it;
 *   - EVENTS, sections, registrations and page addresses are not in this
 *     statement;
 *   - UPLOADED IMAGES ARE NOT DELETED. A2 has no upload, so it has no business
 *     deleting what the upload slice stores. The image reaper is recorded as
 *     that slice's obligation.
 *
 * EXPIRY DOES NOT DEPEND ON THIS ROUTE. Every read and every write filters
 * expired drafts out already, so a cron that never runs leaves rows in the
 * table but reaches nobody's hands. This only reclaims space.
 *
 * NOT SCHEDULED YET. `vercel.json` gains its entry at deployment preparation,
 * separately approved (12.42, ruling 1). The endpoint is here, protected, and
 * tested.
 */

export const runtime = 'nodejs'

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET
  // FAIL CLOSED. No secret configured means nobody may call this, rather than
  // everybody.
  if (!secret) return false
  const header = request.headers.get('authorization')
  if (!header) return false
  return header.replace('Bearer ', '') === secret
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const now = new Date()
  const deleted = await deleteExpiredAnonymousDrafts(now)

  return NextResponse.json({
    deletedAnonymousDrafts: deleted,
    at: now.toISOString(),
  })
}
