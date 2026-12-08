import type { EditorFields } from './editorFields'
import { centsFrom } from './editorFields'

/**
 * The editor's step rail in M1a - slice B (addendum 3.1, 3.2 free case, 3.3 as
 * limited by 12.4 and 12.5, 3.4 as limited by D-8).
 *
 * WHAT IS HERE AND WHAT IS NOT:
 *
 *   first step   "Verify Details" when a flyer is attached, "Event details"
 *                otherwise (3.1). Keyed on WHETHER A COVER EXISTS, not on the
 *                draft's source: 1.1 says the editor must not assume a flyer,
 *                and in slice B a FLYER draft has no flyer yet because the
 *                upload is slice D's. 12.52 ruling 8 settled this - "use the
 *                approved no-cover editor state when no flyer exists".
 *   Tickets      ONLY WHEN IT IS ON (§12.124 T2): Daali does not assume an
 *                event is free, paid or requires registration. Free shows the
 *                RSVP; M1a has no ticket-type storage and no payments, so there
 *                is nothing behind a paid branch (section 8).
 *   Sections & VIP  present only when the organizer added it (3.3: nothing is
 *                pre-added). Sections only, information-only (D-1). No VIP.
 *   Additional Info  the single "Add to your page" block in M1a (D-8).
 *   Publish      NOT HERE. The Publish step is slice C's (12.51 ruling 5,
 *                12.52 ruling 8), and a step that leads nowhere is the
 *                non-functional control the build handoff forbids.
 *
 * The help lines are the mockup's own strings.
 *
 * PURE. No Prisma, no Next, no clock.
 */

export type EditorStepId = 'details' | 'tickets' | 'sections' | 'additional'

export type EditorStep = {
  id: EditorStepId
  label: string
  help: string
}

const usd = (cents: number): string =>
  cents % 100 === 0 ? `$${cents / 100}` : `$${(cents / 100).toFixed(2)}`

export function firstStepLabel(hasCover: boolean): string {
  return hasCover ? 'Verify Details' : 'Event details'
}

/** The heading over the first step, matching the step name (3.1). */
export function firstStepHeading(hasCover: boolean): string {
  return hasCover ? 'Review your event page.' : 'Event details'
}

export function editorSteps(
  fields: EditorFields,
  state: { hasCover: boolean; additionalOn: boolean },
): EditorStep[] {
  const steps: EditorStep[] = [{ id: 'details', label: firstStepLabel(state.hasCover), help: '' }]

  if (fields.ticketsOn) {
    steps.push({
      id: 'tickets',
      label: 'Tickets',
      help: !fields.ticketsFree
        ? ''
        : fields.capacity.trim() === ''
          ? 'RSVP'
          : `RSVP · ${Math.trunc(Number(fields.capacity) || 0)} spots`,
    })
  }

  if (fields.sectionsOn) {
    const complete = fields.sections.filter(
      (s) => s.guests.trim() !== '' && s.price.trim() !== '',
    )
    steps.push({
      id: 'sections',
      label: 'Sections & VIP',
      help: complete.length
        ? complete
            .map((s) => `${Math.trunc(Number(s.guests) || 0)} guests · ${usd(centsFrom(s.price))}`)
            .join(', ')
        : '',
    })
  }

  if (state.additionalOn) {
    steps.push({
      id: 'additional',
      label: 'Additional Info',
      help: fields.additionalInfo.trim() !== '' ? 'Added by you' : 'Nothing written yet',
    })
  }

  return steps
}
