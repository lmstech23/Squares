import { eventsFontVariables } from '@/app/events/fonts'
import '@/app/events/events.css'

/** The Events typefaces and stylesheet, for the public event pages (E1, E2). */
export default function PublicEventLayout({ children }: { children: React.ReactNode }) {
  return <div className={eventsFontVariables}>{children}</div>
}
