import { after } from 'next/server'
import { drainNotifications } from './deliver'

/**
 * START THE QUEUE AFTER THE RESPONSE (T1). Called by a route once its action
 * has committed: the email is sent after the guest or host already has their
 * answer, never inside the action (§12.155). Next's `after()` keeps the work
 * alive past the response.
 *
 * Outside a request (tests, scripts) `after()` is not available; nothing is
 * scheduled, and the caller drains the queue itself (`drainNotifications`).
 * Never throws.
 */
export function kickQueue(): void {
  try {
    after(async () => {
      await drainNotifications().catch(() => {})
    })
  } catch {
    // Not inside a request: the queue waits for the next drain.
  }
}
