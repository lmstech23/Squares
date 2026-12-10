/**
 * THE RSVP CONFIRMATION EMAIL - Board 6, approved in §12.50, word for word:
 *
 *   From "Daali" · subject "You're on the list for [event name]"
 *   "You're on the list!" · "See you there, [first name]."
 *   the event name, date and time, place, "RSVP × 2 · Free"
 *   "View event page" · "Add to calendar" · "Change or cancel RSVP"
 *   "You can change or cancel until [cutoff]."
 *   "You're getting this email because you RSVP'd to [event name] on Daali."
 *
 * The cutoff is the event's start, in its local date, time and zone (§12.50
 * rulings 1 and 3). Every link is built by the sender from stored data (G-43).
 * On dev, with no sending key, it is written to the server log (§12.117).
 */
export type RsvpConfirmationData = {
  personName: string
  eventTitle: string
  /** "Saturday, December 19, 2026 · 7:00 PM – 11:00 PM ET" */
  when: string
  venue: string | null
  partySize: number
  manageUrl: string
  eventUrl: string
  calendarUrl: string
  /** "Saturday, December 19, 2026 at 7:00 PM ET" */
  cutoff: string
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const RSVP_EMAIL_FROM_NAME = 'Daali'

export function renderRsvpConfirmation(d: RsvpConfirmationData) {
  const first = d.personName.trim().split(/\s+/)[0]
  const greeting = first ? `See you there, ${first}.` : 'See you there.'
  const reserved = `RSVP × ${d.partySize} · Free`
  const subject = `You're on the list for ${d.eventTitle}`
  const until = `You can change or cancel until ${d.cutoff}.`
  const why = `You're getting this email because you RSVP'd to ${d.eventTitle} on Daali.`

  const text = [
    `You're on the list!`,
    greeting,
    ``,
    d.eventTitle,
    d.when,
    ...(d.venue ? [d.venue] : []),
    reserved,
    ``,
    `View event page: ${d.eventUrl}`,
    `Add to calendar: ${d.calendarUrl}`,
    `Change or cancel RSVP: ${d.manageUrl}`,
    ``,
    until,
    ``,
    why,
  ].join('\n')

  const btn = (href: string, label: string, primary: boolean) =>
    `<a href="${esc(href)}" style="display:block;text-align:center;margin:0 0 10px;padding:14px 18px;border-radius:12px;font-weight:700;font-size:15px;text-decoration:none;${
      primary ? 'background:#1D4ED8;color:#FFFFFF;' : 'background:#FFFFFF;color:#0F1419;border:2px solid #0F1419;'
    }">${esc(label)}</a>`

  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;background:#F3F2EE;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0F1419;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:520px;background:#FFFFFF;border:1px solid #E2E0DA;border-radius:16px;" cellpadding="0" cellspacing="0"><tr><td style="padding:32px 28px;">
  <div style="width:52px;height:52px;border-radius:999px;background:#DDF3E3;color:#0B5D2A;font-size:28px;line-height:52px;text-align:center;font-weight:800;margin:0 0 16px;">&#10003;</div>
  <h1 style="margin:0 0 6px;font-size:28px;line-height:1.15;font-weight:800;">You&rsquo;re on the list!</h1>
  <p style="margin:0 0 22px;font-size:16px;color:#3B4450;">${esc(greeting)}</p>
  <div style="border:1px solid #E2E0DA;border-radius:14px;padding:16px 18px;margin:0 0 22px;">
    <p style="margin:0 0 6px;font-size:18px;font-weight:800;">${esc(d.eventTitle)}</p>
    <p style="margin:0 0 4px;font-size:15px;color:#3B4450;">${esc(d.when)}</p>
    ${d.venue ? `<p style="margin:0 0 12px;font-size:15px;color:#3B4450;">${esc(d.venue)}</p>` : ''}
    <p style="margin:0;padding-top:12px;border-top:1px solid #E2E0DA;font-size:15px;font-weight:700;">${esc(reserved)}</p>
  </div>
  ${btn(d.eventUrl, 'View event page', true)}
  ${btn(d.calendarUrl, 'Add to calendar', false)}
  <p style="margin:14px 0 6px;text-align:center;"><a href="${esc(d.manageUrl)}" style="color:#1D4ED8;font-weight:700;font-size:15px;">Change or cancel RSVP</a></p>
  <p style="margin:0 0 22px;text-align:center;font-size:14px;color:#3B4450;">${esc(until)}</p>
  <p style="margin:0;font-size:12.5px;color:#6B7280;">${esc(why)}</p>
</td></tr></table>
</td></tr></table></body></html>`

  return { subject, text, html }
}
