import { DaaliMark, EventsShell, INK } from './chrome'

/**
 * THE HOLDING PAGE (Rev 4 §6, T7): an address that leads to nothing public -
 * an unpublished event, or no event at all - says only this. Never a hint of
 * private state, and the same words either way.
 */
export const EVENT_NOT_AVAILABLE = 'This event isn’t available.'

export function HoldingPage() {
  return (
    <EventsShell>
      <main style={{ minHeight: '78vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 20px' }}>
        <h1 style={{ margin: 0, fontSize: 'clamp(26px, 3vw, 36px)', fontWeight: 800, letterSpacing: '-0.02em', color: INK, textAlign: 'center' }}>
          {EVENT_NOT_AVAILABLE}
        </h1>
      </main>
      <footer style={{ padding: '28px 20px 36px', display: 'flex', justifyContent: 'center' }}>
        <DaaliMark size={18} />
      </footer>
    </EventsShell>
  )
}
