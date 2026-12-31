/**
 * The browser tab of an event's public page names the event, as the address
 * page does ("<title> · Daali"); a draft or a missing event reads "Daali"
 * (§12.260). Without it /e/<slug> fell back to the site-wide "Daali Boards".
 */
export function eventTabTitle(ev: { title: string; status: string } | null): string {
  if (!ev || ev.status === 'DRAFT' || !ev.title.trim()) return 'Daali'
  return `${ev.title.trim()} · Daali`
}
