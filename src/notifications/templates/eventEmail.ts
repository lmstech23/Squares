import type { NotificationType } from '../types'

/**
 * ONE BRANDED DAALI EMAIL FOR ALL SIX TRANSACTIONAL MESSAGES (T1, §12.155),
 * on the frame approved in §12.157 and §12.165
 * (daali-ref-email-template-rsvp-confirmation-v2.html): the Daali wordmark and
 * a status label; a heading and one line under it; the event's REAL flyer
 * beside the details on desktop and above them on a phone; title, "Hosted by",
 * date and time, place and "Get directions"; the RSVP box; compact buttons,
 * side by side and centred; the change-or-cancel link with its cutoff when the
 * host allows guest changes; "Powered by Daali". No "You're getting this
 * email…" line (§12.157). WORDING IS DRAFT, reviewed before production.
 *
 * EMAIL-SAFE: tables and inline styles, which is what email clients render.
 * The one <style> block only stacks the two columns on a narrow screen; a
 * client that drops it still shows the email, side by side.
 *
 * PURE: no database, no network. Every link and every value arrives built.
 */

export type EventEmailData = {
  kind: NotificationType
  /** The guest's name as given; the first word is used. */
  personName: string
  eventTitle: string
  hostName: string | null
  /** Absolute URL of the event's own flyer, or null when it has none. */
  flyerUrl: string | null
  /** "Saturday, December 19, 2026" */
  dayLine: string | null
  /** "7:00 PM – 11:00 PM ET" */
  timeLine: string | null
  venueName: string | null
  venueAddress: string | null
  /** Only when the event has an address and the host has not switched it off. */
  directionsUrl: string | null
  partySize: number
  /** RSVP_UPDATED: the size before the change. */
  previousPartySize?: number | null
  eventUrl: string
  calendarUrl: string
  /** The change-or-cancel link and its cutoff; null when guests may not change. */
  manage: { url: string; cutoff: string } | null
  /** EVENT_CHANGED: what changed, old and new. */
  changed?: { label: string; was: string; now: string }[]
}

export type RenderedEmail = { subject: string; html: string; text: string }

const INK = '#0F1419'
const MUTED = '#3B4450'
const SOFT = '#5B6470'
const EDGE = '#E2E0DA'
const BLUE = '#1D4ED8'
const FONT = "Inter, 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif"

const PILLS = {
  green: ['#0B5D2A', '#DDF3E3'],
  blue: ['#1E40AF', '#E1E8FD'],
  grey: ['#3B4450', '#ECEBE7'],
  amber: ['#8A4B00', '#FCEBD3'],
  red: ['#A11B2B', '#FBE1E4'],
} as const

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

const firstName = (name: string) => name.trim().split(/\s+/)[0] || ''
/** "See you there, Jordan." - or "See you there." when no name was given. */
const named = (sentence: string, first: string) => (first ? `${sentence}, ${first}.` : `${sentence}.`)

type Copy = {
  subject: string
  pill: string
  tone: keyof typeof PILLS
  heading: string
  line: string
  /** Right-hand side of the RSVP box. */
  rsvpState: string
  calendar: boolean
  /** The details block shows "Get directions" (never for a cancelled or removed RSVP). */
  directions: boolean
  /** The change-or-cancel link can appear (still only when the host allows it). */
  manage: boolean
}

/** The words of each email. Draft wording (§12.165 item 1). */
export function copyFor(d: EventEmailData): Copy {
  const first = firstName(d.personName)
  const host = d.hostName?.trim() || 'The host'
  switch (d.kind) {
    case 'RSVP_CONFIRMED':
      return {
        subject: `You're on the list for ${d.eventTitle}`, pill: 'RSVP confirmed', tone: 'green',
        heading: "You're on the list!", line: named('See you there', first),
        rsvpState: 'Free', calendar: true, directions: true, manage: true,
      }
    case 'RSVP_UPDATED':
      return {
        subject: `Your RSVP for ${d.eventTitle} is updated`, pill: 'RSVP updated', tone: 'blue',
        heading: 'Your RSVP is updated.', line: named(`You're now down for ${d.partySize}`, first),
        rsvpState: 'Free', calendar: true, directions: true, manage: true,
      }
    case 'RSVP_CANCELLED':
      return {
        subject: `Your RSVP for ${d.eventTitle} is cancelled`, pill: 'RSVP cancelled', tone: 'grey',
        heading: 'Your RSVP is cancelled.', line: `You're no longer on the list for ${d.eventTitle}.`,
        rsvpState: 'Cancelled', calendar: false, directions: false, manage: false,
      }
    case 'RSVP_REMOVED':
      return {
        subject: `Your RSVP for ${d.eventTitle} was removed`, pill: 'RSVP removed', tone: 'grey',
        heading: 'Your RSVP was removed.',
        line: `The host removed your RSVP for ${d.eventTitle}. If you have questions, please contact ${d.hostName?.trim() || 'the host'}.`,
        rsvpState: 'Removed', calendar: false, directions: false, manage: false,
      }
    case 'EVENT_CANCELLED':
      return {
        subject: `${d.eventTitle} is cancelled`, pill: 'Event cancelled', tone: 'red',
        heading: 'This event is cancelled.', line: `${host} has cancelled ${d.eventTitle}. You don't need to do anything.`,
        rsvpState: 'Cancelled', calendar: false, directions: false, manage: false,
      }
    case 'EVENT_CHANGED':
      return {
        subject: `${d.eventTitle}: the details changed`, pill: 'Event updated', tone: 'amber',
        heading: 'The event details changed.', line: named('Here are the new details', first),
        rsvpState: 'Free', calendar: true, directions: true, manage: true,
      }
  }
}

const icon = {
  host: '<circle cx="12" cy="8" r="4"></circle><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"></path>',
  date: '<rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M3 10h18M8 3v4M16 3v4"></path>',
  place: '<path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z"></path><circle cx="12" cy="10" r="2.5"></circle>',
}

function detailRow(kind: keyof typeof icon, html: string): string {
  return `<tr><td valign="top" width="28" style="padding:0 0 14px 0;width:28px"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;margin-top:2px">${icon[kind]}</svg></td><td valign="top" style="padding:0 0 14px 0;font-family:${FONT};font-size:15px;line-height:1.45;color:${MUTED}">${html}</td></tr>`
}

function button(href: string, label: string, primary: boolean): string {
  const style = primary
    ? `display:inline-block;padding:13px 22px;border-radius:12px;font-family:${FONT};font-weight:700;font-size:15px;line-height:1.2;text-decoration:none;background:${BLUE};color:#FFFFFF;border:2px solid ${BLUE}`
    : `display:inline-block;padding:13px 22px;border-radius:12px;font-family:${FONT};font-weight:700;font-size:15px;line-height:1.2;text-decoration:none;background:#FFFFFF;color:${INK};border:2px solid ${INK}`
  return `<td style="padding:0 5px 10px 5px;white-space:nowrap"><a class="btn" href="${esc(href)}" style="${style};white-space:nowrap">${esc(label)}</a></td>`
}

export function renderEventEmail(d: EventEmailData): RenderedEmail {
  const c = copyFor(d)
  const [pillFg, pillBg] = PILLS[c.tone]
  const manage = c.manage ? d.manage : null
  const directions = c.directions ? d.directionsUrl : null

  const place = d.venueName || d.venueAddress
    ? `${d.venueName ? `<strong style="color:${INK}">${esc(d.venueName)}</strong>` : ''}${d.venueName && d.venueAddress ? '<br>' : ''}${d.venueAddress ? esc(d.venueAddress) : ''}${directions ? `<br><a href="${esc(directions)}" style="font-weight:600;color:${BLUE}">Get directions</a>` : ''}`
    : null
  const when = d.dayLine || d.timeLine
    ? `${d.dayLine ? `<strong style="color:${INK}">${esc(d.dayLine)}</strong>` : ''}${d.dayLine && d.timeLine ? '<br>' : ''}${d.timeLine ? esc(d.timeLine) : ''}`
    : null

  const details = `<p style="margin:0 0 14px 0;font-family:${FONT};font-size:22px;line-height:1.2;font-weight:800;letter-spacing:-0.02em;color:${INK}">${esc(d.eventTitle)}</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
${d.hostName ? detailRow('host', `Hosted by <strong style="color:${INK}">${esc(d.hostName)}</strong>`) : ''}
${when ? detailRow('date', when) : ''}
${place ? detailRow('place', place) : ''}
</table>`

  const flyer = d.flyerUrl
    ? `<img src="${esc(d.flyerUrl)}" width="200" alt="Event flyer" style="display:block;width:200px;max-width:100%;height:auto;border-radius:12px;border:0">`
    : ''

  const eventBlock = flyer
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
<td class="col flyer-cell" valign="top" width="200" style="width:200px;padding:0 24px 0 0">${flyer}</td>
<td class="col" valign="top" style="padding:0">${details}</td>
</tr></table>`
    : details

  const changed = d.kind === 'EVENT_CHANGED' && d.changed?.length
    ? `<tr><td style="padding:0 0 24px 0"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border:1px solid #F1D3A6;background:#FFF8EC;border-radius:12px"><tr><td style="padding:16px 18px;font-family:${FONT}">
<p style="margin:0 0 10px 0;font-size:12px;font-weight:700;letter-spacing:0.08em;color:#8A4B00">WHAT CHANGED</p>
${d.changed.map((x) => `<p style="margin:0 0 10px 0;font-size:14px;line-height:1.4;color:${INK}"><strong>${esc(x.label)}</strong><br><span style="color:${SOFT};text-decoration:line-through">${esc(x.was)}</span><br><span style="font-size:15px;font-weight:600">${esc(x.now)}</span></p>`).join('\n')}
</td></tr></table></td></tr>`
    : ''

  const was = d.kind === 'RSVP_UPDATED' && d.previousPartySize
    ? ` <span style="font-size:14px;font-weight:500;color:${SOFT}">(Was × ${d.previousPartySize})</span>`
    : ''
  const rsvpBox = `<tr><td style="padding:0 0 24px 0"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border:1px solid ${EDGE};border-radius:12px"><tr>
<td style="padding:16px 18px;font-family:${FONT}"><span style="display:block;font-size:12px;font-weight:700;letter-spacing:0.08em;color:${SOFT}">YOUR RSVP</span><span style="display:block;font-size:16px;font-weight:700;color:${INK}">RSVP × ${d.partySize}${was}</span></td>
<td align="right" style="padding:16px 18px;font-family:${FONT};font-size:16px;font-weight:700;color:${INK}">${esc(c.rsvpState)}</td>
</tr></table></td></tr>`

  const buttons = `<tr><td align="center" style="padding:0 0 14px 0"><table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr>
${button(d.eventUrl, 'View event page', true)}${c.calendar ? button(d.calendarUrl, 'Add to calendar', false) : ''}
</tr></table></td></tr>`

  const manageBlock = manage
    ? `<tr><td align="center" style="padding:0 0 24px 0;font-family:${FONT};text-align:center">
<a href="${esc(manage.url)}" style="font-weight:700;font-size:15px;color:${BLUE}">Change or cancel RSVP</a>
<p style="margin:6px 0 0 0;font-size:14px;line-height:1.5;color:${MUTED}">You can change or cancel until ${esc(manage.cutoff)}.</p>
</td></tr>`
    : ''

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(c.subject)}</title>
<style>@media (max-width: 520px) { .col { display: block !important; width: 100% !important; } .flyer-cell { padding: 0 0 24px 0 !important; } .flyer-cell img { margin: 0 auto !important; width: 220px !important; } .card { padding: 24px !important; } h1 { font-size: 28px !important; } .btn { padding: 13px 16px !important; font-size: 14px !important; } }</style>
</head>
<body style="margin:0;padding:0;background:#F3F2EE">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#F3F2EE"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:600px;background:#FFFFFF;border:1px solid ${EDGE};border-radius:16px">
<tr><td class="card" style="padding:40px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
<tr><td style="padding:0 0 20px 0;border-bottom:1px solid ${EDGE}"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
<td style="font-family:${FONT};font-size:24px;font-weight:800;letter-spacing:-0.04em;color:${INK}">Daali</td>
<td align="right"><span style="display:inline-block;font-family:${FONT};font-size:13px;font-weight:600;color:${pillFg};background:${pillBg};padding:6px 12px;border-radius:999px">${esc(c.pill)}</span></td>
</tr></table></td></tr>
<tr><td style="padding:24px 0 24px 0;font-family:${FONT}">
<h1 style="margin:0 0 6px 0;font-size:32px;line-height:1.15;font-weight:800;letter-spacing:-0.03em;color:${INK}">${esc(c.heading)}</h1>
<p style="margin:0;font-size:16px;line-height:1.5;color:${MUTED}">${esc(c.line)}</p>
</td></tr>
${changed}
<tr><td style="padding:0 0 24px 0">${eventBlock}</td></tr>
${rsvpBox}
${buttons}
${manageBlock}
<tr><td style="padding:20px 0 0 0;border-top:1px solid ${EDGE};font-family:${FONT};font-size:13px;line-height:1.5;color:${SOFT}">Powered by <strong style="color:${INK}">Daali</strong></td></tr>
</table>
</td></tr></table>
</td></tr></table>
</body></html>`

  const lines = [
    c.heading,
    c.line,
    '',
    ...(d.kind === 'EVENT_CHANGED' && d.changed?.length
      ? ['What changed:', ...d.changed.map((x) => `  ${x.label}: ${x.now} (was ${x.was})`), '']
      : []),
    d.eventTitle,
    ...(d.hostName ? [`Hosted by ${d.hostName}`] : []),
    ...[d.dayLine, d.timeLine].filter((x): x is string => Boolean(x)),
    ...[d.venueName, d.venueAddress].filter((x): x is string => Boolean(x)),
    ...(directions ? [`Get directions: ${directions}`] : []),
    '',
    `Your RSVP: RSVP × ${d.partySize}${d.kind === 'RSVP_UPDATED' && d.previousPartySize ? ` (was × ${d.previousPartySize})` : ''} · ${c.rsvpState}`,
    '',
    `View event page: ${d.eventUrl}`,
    ...(c.calendar ? [`Add to calendar: ${d.calendarUrl}`] : []),
    ...(manage ? ['', `Change or cancel RSVP: ${manage.url}`, `You can change or cancel until ${manage.cutoff}.`] : []),
    '',
    'Powered by Daali',
  ]
  return { subject: c.subject, html, text: lines.join('\n') }
}
