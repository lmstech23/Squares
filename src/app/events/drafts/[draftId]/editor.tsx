'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { FieldError } from '@/domain/eventValidation'
import {
  draftPatchBody, eventPatchBody, fieldsAfterReplacement, fieldsFrom, pageStyleOf, sectionsBody,
  NEW_SECTION_ROW, NEW_VIP_ROW, NEW_TICKET_ROW, EMPTY_FIELDS, stepCapacity, stepHasEntries, withStoredTimes,
  stepTickets, ticketRowsFor, ticketTypesFromFields,
  type EditorFields, type EditorSection, type EditorTicketType, type EditorVipPackage, type PageTheme, type TitleFont,
} from '@/lib/events/editorFields'
import { OWN_DEFAULTS, pageColorProblems } from '@/lib/events/pageColors'
import { editorSteps, firstStepHeading, type EditorStepId } from '@/lib/events/editorSteps'
import { classifySave } from '@/lib/events/saveOutcome'
import { errorDestination, unplacedErrors } from '@/lib/events/saveErrors'
import { UPLOAD_NEW_FLYER } from '@/domain/flyer/messages'
import { DESCRIPTION_MAX, TICKET_NAME_MAX, VIP_DESCRIPTION_MAX, VIP_NAME_MAX } from '@/domain/draftLimits'
import type { ReplacementChoice } from '@/domain/flyer/replacement'
import {
  backAction,
} from '@/lib/events/editorActions'
import { plannedRequests, saveFeedback, type SaveHalf } from '@/lib/events/savePlan'
import {
  LEAVE_WARNING_LEAVE, LEAVE_WARNING_RETRY, LEAVE_WARNING_TITLE,
  hasUnsavedEdits, leaveAfterSave, planLeave, shouldPromptOnUnload, warningAfterRetry,
} from '@/lib/events/leaveEditor'
import {
  deviceZone, shouldApplyDeviceZone, timezoneSourceFor, zoneLabel, zoneOptions,
} from '@/domain/timezoneChoices'
import {
  BLUE, CARD, EDGE, EDITOR_CANVAS, FIELD_EDGE, INK, MUTED, PAGE, SURFACE,
  EventsShell, EventsHeader, EventsFooter,
} from '../../_components/chrome'
import {
  FlyerLimitNotice, OverwriteDetailsPrompt, type PendingReplacement,
} from '../../_components/flyer-notice'
import { FlyerUpload } from '../../_components/flyer-upload'
import { FlyerViewer } from '../../_components/flyer-viewer'
import { GuestPage } from '../../_components/guest-page'
import { effectiveLook, guestPageView, type GuestPageView } from '@/lib/events/guestPage'
import type { FlyerPalette } from '@/domain/flyer/palette'
import { EyeIcon, TrashIcon, UploadIcon } from '../../_components/icons'
import { DeleteDraftDialog } from '../../_components/delete-draft-dialog'
import { canOfferDelete } from '@/lib/events/deleteDraftOption'
import { DraftOptions, EventOptions } from '../../_components/draft-options'
import { CancelEventDialog } from '../../_components/event-actions'
import { topRightOptions, type EditorEventStatus } from '@/lib/events/eventOptions'
import { PublishStep, type AddressState } from '../../_components/publish-step'
import { checklistFor } from '@/lib/events/publishChecklist'
import type { PublishRowId } from '@/domain/publishReadiness'
import { checkVanityPath, suggestVanityPath } from '@/domain/vanity'
import { DraftUnavailable } from './draft-unavailable'
import { signOutAndLandOnEvents } from '../../_components/account-menu'
import { SchedulingStep, localClock, shortRange } from '../../_components/scheduling-step'
import { PublishedSchedule } from '../../_components/published-schedule'
import { initialChoices } from '@/lib/events/addToYourPage'
import type { DraftRepeat } from '@/domain/draftDetails'
import type { DraftSchedule } from '@/domain/scheduling/schedule'
import { MONTHS, parseYmd, shortDay } from '@/domain/seriesDates'
import { todayIn } from '@/domain/flyer/readingPlan'
import {
  NO_REPEAT, afterZoneChange, carryIn, firstSessionFields, keepValidAnswers, repeatBody, repeatPlan, repeatStateFrom, repeats, scheduleProblem as stepRefusal, scheduleSummary,
  type RepeatState,
} from '@/lib/events/repeatState'

/**
 * The event editor - M1a slice B.
 *
 * WHAT IT SAVES TO DEPENDS ON WHETHER THE EVENT EXISTS (12.52, ruling 2):
 *
 *   no event yet   PATCH /api/events/drafts/<draftId>
 *   event exists   PATCH /api/events/<eventId>, and the Sections step through
 *                  PUT /api/events/<eventId>/sections
 *
 * A COMPLETE SAVE BY A SIGNED-IN OWNER CONVERTS THE DRAFT, inside that save's
 * own transaction, and answers with the new event id - so the editor adopts it
 * and switches target from then on. A 409 DRAFT_CONVERTED is the concurrent
 * version of the same thing (a second tab, or the claim that ran while this
 * save was in flight): the editor adopts the id and REPLAYS THE SAME PAYLOAD
 * against the event, because the alternative is losing what the organizer just
 * typed.
 *
 * NO PUBLISH STEP AND NO PREVIEW. Both are slice C's (12.52, ruling 8). A step
 * or a button that leads nowhere is the non-functional control the build
 * handoff forbids, so neither is rendered here.
 *
 * THE DECISIONS ARE NOT IN THIS FILE. The step list, the payloads, the response
 * branches, the zone rules - each is a unit-tested module under
 * src/lib/events or src/domain, because this repository has no UI test harness
 * and 12.52 ruling 10 does not authorize adding one. What is left here is
 * markup and event handlers.
 */

const label = { fontSize: 13, fontWeight: 600, color: MUTED } as const
const input = {
  height: 52, width: '100%', boxSizing: 'border-box' as const, border: `1.5px solid ${FIELD_EDGE}`,
  borderRadius: 10, padding: '0 14px', font: 'inherit', fontSize: 16, background: CARD, color: INK,
}
const card = {
  background: CARD, border: `1px solid ${EDGE}`, borderRadius: 14, padding: 18,
  display: 'flex', flexDirection: 'column' as const, gap: 14,
}

/**
 * The three title fonts, each named through the variable the Events layout
 * defines (12.60, ruling 4).
 *
 * THE VARIABLE IS NOT DECORATION. `next/font` serves each family from this
 * origin under a GENERATED name - `__Playfair_Display_e8ce9c` and the like - so a rule that
 * asks for "Playfair Display" by its real name matches nothing and lands on the
 * next entry in the stack. These three previews were written that way, so Serif
 * rendered in Georgia and Condensed in Arial Narrow while the files were
 * loaded and sitting unused. The real names stay behind each variable for a
 * device that happens to have the font installed, and the generic last.
 *
 * Clean is still the default (12.60, ruling 4); what changed is what the other
 * two LOOK like, not which one is selected.
 */
/**
 * The slim warning's colours, read out of slim-warning-desktop-1440.png
 * pixel by pixel rather than guessed: a soft red tint, a small solid mark, and
 * a message dark enough to read on the tint.
 */
/** "View original flyer" and "Upload new flyer" (§12.127 item 3). */
const FLYER_BUTTON = {
  minHeight: 44, padding: '0 16px', borderRadius: 10, border: '1px solid #D9D6CF', background: '#FFFFFF',
  display: 'inline-flex', alignItems: 'center', gap: 8, font: 'inherit', fontSize: 14, fontWeight: 600,
  cursor: 'pointer', boxShadow: '0 1px 2px rgba(15, 20, 25, 0.04)',
} as const

const WARN_BG = '#FBEFE9'
const WARN_MARK = '#B4381A'
const WARN_INK = '#8A2A12'
/** Publish refused with nothing on the checklist to point at (defect of 2026-12-10). */
const NOT_READY_TO_PUBLISH =
  'This draft isn’t ready to publish yet. Check the event name, date and start time on Verify Details.'

const FONTS: { id: TitleFont; label: string; family: string; weight: number }[] = [
  { id: 'SERIF', label: 'Serif', family: "var(--font-playfair), 'Playfair Display', Georgia, serif", weight: 800 },
  { id: 'CLEAN', label: 'Clean', family: "var(--font-inter-tight), 'Inter Tight', Inter, system-ui, sans-serif", weight: 800 },
  { id: 'CONDENSED', label: 'Condensed', family: "var(--font-oswald), Oswald, 'Arial Narrow', sans-serif", weight: 700 },
]

const THEMES: { id: PageTheme; label: string; a: string; b: string }[] = [
  { id: 'NAVY_GOLD', label: 'Navy and gold', a: '#13202C', b: '#E9C37B' },
  { id: 'DAALI_BLUE', label: 'Daali blue', a: '#1D4ED8', b: '#0F5C4D' },
  { id: 'BLACK_WHITE', label: 'Black and white', a: '#0F1419', b: '#FFFFFF' },
]

export function EventEditor({
  draftId,
  initialEventId,
  initialFields,
  signedIn,
  email,
  hasCover,
  readingFilled,
  hadSections,
  claimOnMount,
  flyerUrl = null,
  storedTimes = null,
  additionalFromFlyer = false,
  flyerPalette = null,
  hostName = null,
  publishedAddress = null,
  initialStep = null,
  initialRepeat = null,
  repeatLocked = false,
  eventStatus = null,
  eventPageHref = null,
  seriesId = null,
}: {
  /**
   * The series this event is a date of (R2, scope 5.5), or null. Its page
   * style is then changed for every date at once (events.setSeriesPageStyle).
   */
  seriesId?: string | null
  /** The event's status, when the draft has become one (§12.230: "Event options" once published or closed). */
  eventStatus?: EditorEventStatus | null
  /** The event page, where the host lands after cancelling from "Event options" (§12.233). */
  eventPageHref?: string | null
  /**
   * The stored schedule (the Scheduling step's, G7) or R1's stored repeat,
   * or null. The prop keeps R1's name so a one-time event's page is unchanged.
   */
  initialRepeat?: DraftSchedule | DraftRepeat | null
  /** Published, or a date of a series - Scheduling is not offered. */
  repeatLocked?: boolean
  /** The address this event is published at, when it is (E1). */
  publishedAddress?: string | null
  /** Open on this step - "publish" when the host returns from signing in. */
  initialStep?: 'publish' | null
  /** The current flyer's own colours (§12.133), or null. */
  flyerPalette?: FlyerPalette | null
  /** The host's display name for the guest page, when there is one. */
  hostName?: string | null
  draftId: string
  initialEventId: string | null
  initialFields: EditorFields
  signedIn: boolean
  /** The signed-in organizer's address, for the account menu (§12.66). */
  email: string | null
  hasCover: boolean
  /**
   * Did a reading actually fill anything (§12.87 finding 2)? Derived from the
   * draft's own field origins, so EVERY route into the editor gets the same
   * answer - an unreadable flyer and a refused one both say no.
   */
  readingFilled: boolean
  hadSections: boolean
  claimOnMount: boolean
  /**
   * The one permanent flyer address, `/f/<flyerId>` - M1a slice D1. Null when
   * no flyer was uploaded, which is the "Build it yourself" path.
   */
  flyerUrl?: string | null
  /**
   * The stored instants of a draft with NO ZONE (§12.105 item 2), so a saved
   * date can be shown once the device zone is known. Null when there is a zone.
   */
  storedTimes?: { startsAt: string | null; endsAt: string | null } | null
  /** Additional Info was written by the flyer reading (H-005). */
  additionalFromFlyer?: boolean
}) {
  const [fields, setFields] = useState<EditorFields>(initialFields)
  /**
   * THE SCHEDULING STEP (G7). Added from "Add to your page"; its step comes
   * right after Verify Details, and a one-time event never sees it. Its
   * choices are held apart from the fields and saved on their own route
   * (events.setSchedule), AFTER the details, because the draft's ordinary save
   * replaces its details document. A draft that already repeats (a stored
   * schedule, or R1's repeat) opens with Scheduling added.
   */
  const [repeat, setRepeat] = useState<RepeatState>(() => repeatStateFrom(initialRepeat))
  // SELECTED STAYS SELECTED (Jan 1): a host who chose Scheduling finds it listed
  // and selected every time the event is edited, on any date, before and after
  // publishing. Once published the schedule shows and cannot be changed.
  const startChoices = initialChoices(initialFields, initialRepeat, repeatLocked)
  /** A published repeating event: its Scheduling step is "Your schedule" (R4, R5 "this date"; §12.262). */
  const publishedSchedule = repeatLocked && Boolean(seriesId)
  const [schedulingOn, setSchedulingOn] = useState<boolean>(startChoices.scheduling)
  /** Something is stored on the server ("null" when nothing), so taking Scheduling off clears it. */
  const [savedRepeat, setSavedRepeat] = useState<string>(() => JSON.stringify(initialRepeat ?? null))
  const repeatFields = { date: fields.date, start: fields.start, end: fields.end, timezone: fields.timezone }
  /** What the step would save now: the schedule, or null when Scheduling is off or not repeating. */
  const scheduleWanted = schedulingOn && repeats(repeat) ? repeatBody(repeat, repeatFields) : null
  /** What the server holds, in the same terms, for "is anything unsaved?". */
  const [scheduleBaseline, setScheduleBaseline] = useState<string>(() => JSON.stringify(scheduleWanted))
  /** Today in the event's zone, as publishing reckons the 12-month horizon. Set after mount (no hydration mismatch). */
  const [today, setToday] = useState<string | undefined>(undefined)
  useEffect(() => {
    setToday(fields.timezone ? todayIn(fields.timezone) : undefined)
  }, [fields.timezone])
  // A CHANGED TIME ZONE ASKS EVERY CLOCK-CHANGE QUESTION AGAIN (§12.248 item 1):
  // the answers were for the old zone's clocks. Unticked dates are kept.
  const zoneBefore = useRef(fields.timezone)
  useEffect(() => {
    if (zoneBefore.current && zoneBefore.current !== fields.timezone) setRepeat((r) => afterZoneChange(r))
    zoneBefore.current = fields.timezone
  }, [fields.timezone])
  /** "Schedule saved." on the next step (V3AfterContinue), until the step changes. */
  const [scheduleSaved, setScheduleSaved] = useState<{ text: string; on: EditorStepId } | null>(null)
  /** "Save and continue" pressed on Scheduling with something unfinished (AC10). */
  const [scheduleAttention, setScheduleAttention] = useState(false)

  /**
   * THE THREE FLYER SURFACES - M1a slice D1.
   *
   * They are read from the address once, on mount, and then cleared from it.
   * The upload route already knows the outcome, and the alternative - having
   * the editor ask again - would mean a second request whose answer could
   * differ from the one that produced the redirect.
   *
   * Clearing the query afterwards matters: a reload must not re-show a limit
   * line about a reading that happened before, and a shared address must not
   * carry one at all.
   */
  const [notice, setNotice] = useState<'DAILY_SCANS' | 'SPEND_CEILING' | null>(null)
  const [pending, setPending] = useState<PendingReplacement | null>(null)
  const [applyingPlan, setApplyingPlan] = useState(false)
  const [flyerOpen, setFlyerOpen] = useState(false)
  /** Focus returns here when the full-screen flyer closes (12.83). */
  const viewFlyerRef = useRef<HTMLButtonElement | null>(null)
  const [currentFlyerUrl, setCurrentFlyerUrl] = useState<string | null>(flyerUrl)
  /** Published or closed: "Upload new flyer" replaces the picture only (§12.264). */
  const liveFlyer = eventStatus === 'PUBLISHED' || eventStatus === 'CLOSED'
  /** The current flyer's colours; replaced with the flyer (§12.133). */
  const [palette, setPalette] = useState<FlyerPalette | null>(flyerPalette)
  /**
   * THE FORM STATE AS THE EVENT CURRENTLY HOLDS IT (12.53, ruling 1).
   *
   * `eventPatchBody` diffs against this, so an unchanged field is never sent -
   * which is what keeps a locked time zone from refusing an edit to a field
   * that is not locked, and what keeps a sections retry from re-sending details
   * that already landed (ruling 4). It starts at what the server read, because
   * that IS what the event holds, and moves forward only when a save lands.
   */
  const [savedFields, setSavedFields] = useState<EditorFields>(initialFields)
  const [eventId, setEventId] = useState<string | null>(initialEventId)
  const [step, setStep] = useState<EditorStepId>(initialStep ?? 'details')
  /** The event id as soon as a save converts the draft, for Publish (E1-3). */
  const eventIdRef = useRef<string | null>(initialEventId)
  /** THE PAGE ADDRESS (E1-2): prefilled from the name until the host types. */
  const [address, setAddress] = useState('')
  const [addressTouched, setAddressTouched] = useState(false)
  const [addressState, setAddressState] = useState<AddressState>({ kind: 'idle' })
  const [publishing, setPublishing] = useState(false)
  const [publishAttention, setPublishAttention] = useState(false)
  const [publishFailure, setPublishFailure] = useState<string | null>(null)
  /** Bumped by a refused save; the effect below brings the first message into view. */
  const [scrollToError, setScrollToError] = useState(0)
  useEffect(() => {
    if (!scrollToError) return
    const frame = window.requestAnimationFrame(() => {
      // A refused "Save and continue" on Scheduling names its field (§12.228); otherwise the first message.
      const target = document.querySelector('.dr-main [data-refusal]') ?? document.querySelector('.dr-main [role="alert"]')
      target?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [scrollToError])
  const [errors, setErrors] = useState<FieldError[]>([])
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const [partial, setPartial] = useState<string | null>(null)
  const [gone, setGone] = useState(false)
  const [additionalOn, setAdditionalOn] = useState(startChoices.additional)
  // The chip rides in the form, so a choice with no text yet is saved (§12.264 item C).
  useEffect(() => {
    setFields((f) => (f.additionalOn === additionalOn ? f : { ...f, additionalOn }))
  }, [additionalOn])
  const [confirmRemoveSections, setConfirmRemoveSections] = useState(false)
  /** "Delete this draft?" is open, and the delete in flight (§12.124 T3). */
  const [confirmDelete, setConfirmDelete] = useState(false)
  /** "Cancel event" chosen in "Event options" (§12.230): the existing confirmation is open. */
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteFailed, setDeleteFailed] = useState(false)
  /**
   * LEAVING FOR THE LANDING PAGE (12.60, ruling 5). `leaving` is set once the
   * organizer is on their way out - after a save that landed, or after they
   * read the warning and chose to go anyway - so the browser is not made to ask
   * the same question a second time on the way.
   */
  const [leaveWarning, setLeaveWarning] = useState(false)
  const [leaving, setLeaving] = useState(false)
  /**
   * WHAT THE PENDING DEPARTURE WAS. The warning is the same either way, but
   * "Leave without saving" has to finish the thing the organizer actually
   * asked for - go to the landing page, or sign out (§12.66).
   */
  const [leavingFor, setLeavingFor] = useState<'landing' | 'signout'>('landing')
  const router = useRouter()
  /**
   * The left column's panels, collapsed to start (§12.56, ruling 2).
   *
   * The approved screen opens on the form, not on three open accordions: Page
   * Style is two rows showing what is currently chosen, and "Add to your page"
   * is one row showing how much has been added. Each says enough closed that
   * opening it is a choice rather than a search.
   */
  const [openFont, setOpenFont] = useState(false)
  const [openColors, setOpenColors] = useState(false)
  /** The phone's full-screen preview (§3.1; handoff §4). */
  const [previewOpen, setPreviewOpen] = useState(false)
  const previewButtonRef = useRef<HTMLButtonElement | null>(null)
  const claimed = useRef(false)

  const set = <K extends keyof EditorFields>(key: K, value: EditorFields[K]) =>
    setFields((f) => ({ ...f, [key]: value }))

  /**
   * THE CLAIM. A signed-in organizer arriving with the anonymous cookie still
   * set: this GET is what A2's state-driven hook claims the draft on. Once,
   * guarded by a ref so a re-render cannot repeat it.
   */
  useEffect(() => {
    if (!claimOnMount || claimed.current) return
    claimed.current = true
    void fetch(`/api/events/drafts/${draftId}`, { method: 'GET' })
  }, [claimOnMount, draftId])

  /**
   * A NEW FLYER CAME BACK - "Upload new flyer" (§12.108).
   *
   * NOTHING ON THE DRAFT HAS CHANGED, NOT EVEN THE COVER (H-021). The reading
   * is held, and the organizer is asked "Overwrite existing details?" - the
   * same prompt in every case (§12.125). A limit refusal replaces the
   * question, because there is no reading to apply.
   */
  function onFlyerReplaced(result: {
    draftId: string
    unreadable: boolean
    coverImageUrl?: string
    refusal?: { kind: 'DAILY_SCANS' | 'SPEND_CEILING' } | null
    pending?: PendingReplacement | null
  }) {
    setFlyerOpen(false)
    // An unreadable replacement is reported by the upload control itself and
    // never reaches here (§12.108 item 5); this is the belt to that brace.
    if (result.unreadable) return
    if (result.refusal) {
      setPending(null)
      setNotice(result.refusal.kind)
      return
    }
    setNotice(null)
    setPending(result.pending ?? null)
    // A published event: the picture only, already on the page (§12.264).
    if (liveFlyer && result.coverImageUrl) setCurrentFlyerUrl(result.coverImageUrl)
  }

  /**
   * THE ORGANIZER'S ANSWER to "Overwrite existing details?" (§12.125).
   *
   * NULL - Escape or a tap outside, closing it without an answer - SENDS
   * NOTHING. The draft and its cover stay exactly as they were. The reading
   * has been counted either way (12.75), because it succeeded before the
   * question was asked.
   *
   * YES (REPLACE) and NO (KEEP) go to the server. Yes applies the cover and the
   * clean slate in one write and the form is refreshed from the draft as it
   * now stands; No changes the cover only and the form is left as it is.
   */
  async function answerReplacement(choice: ReplacementChoice | null) {
    const plan = pending
    if (!choice || !plan || !plan.flyerId) {
      setPending(null)
      return
    }
    setApplyingPlan(true)
    try {
      const res = await fetch(`/api/events/drafts/${draftId}/flyer-replacement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          flyerId: plan.flyerId,
          choice,
          values: plan.values ?? {},
          zone: plan.zone ?? null,
          detected: plan.detected ?? null,
          admission: plan.admission ?? null,
        }),
      })
      const body = await res.json().catch(() => null)
      if (!res.ok || !body?.loaded) {
        // Nothing was applied: the draft and its cover are as they were.
        setSaveFailed(true)
        return
      }
      const after = fieldsAfterReplacement(choice, fieldsFrom(body.loaded), fields, savedFields)
      setCurrentFlyerUrl(body.coverImageUrl ?? null)
      // The new flyer brings its own colours; the host's Light / Dark choice
      // is theirs and stays exactly as it was (§12.134 item 3).
      setPalette(body.coverPalette ?? null)
      setFields({ ...after.fields, pageLook: fields.pageLook })
      setSavedFields({ ...after.saved, pageLook: savedFields.pageLook })
      setAdditionalOn(after.fields.additionalInfo.trim() !== '')
      setErrors([])
      setPending(null)
    } finally {
      setApplyingPlan(false)
    }
  }

  /**
   * READ THE UPLOAD'S OUTCOME OFF THE ADDRESS, ONCE, THEN CLEAR IT - slice D1.
   *
   *   ?notice=DAILY_SCANS | SPEND_CEILING   a limit stopped the reading
   *   ?pending=<base64 JSON>                a replacement awaits Yes or No
   *
   * CLEARED IMMEDIATELY, with `replaceState` so no history entry is added. A
   * reload must not re-show a limit line about a reading that already
   * happened, and an address someone pastes to a colleague must not carry one
   * at all.
   */
  const readQuery = useRef(false)
  useEffect(() => {
    if (readQuery.current) return
    readQuery.current = true

    const params = new URLSearchParams(window.location.search)
    const n = params.get('notice')
    if (n === 'DAILY_SCANS' || n === 'SPEND_CEILING') setNotice(n)

    const raw = params.get('pending')
    if (raw) {
      try {
        const parsed = JSON.parse(atob(raw)) as PendingReplacement
        // Shape-checked rather than trusted: this arrives through the address
        // bar, so anyone can put anything in it.
        // A held flyer must be named, or there is nothing to answer (§12.108).
        if (parsed && typeof parsed === 'object' && typeof parsed.flyerId === 'string') {
          setPending({
            flyerId: parsed.flyerId, values: parsed.values, zone: parsed.zone,
            detected: parsed.detected, admission: parsed.admission,
          })
        }
      } catch {
        // A malformed value shows nothing. It cannot be made to show a
        // confirmation box about fields it invented.
      }
    }

    if (n || raw) {
      params.delete('notice')
      params.delete('pending')
      const query = params.toString()
      window.history.replaceState({}, '', window.location.pathname + (query ? `?${query}` : ''))
    }
  }, [])

  /**
   * THE DEVICE ZONE IS THE FALLBACK, and only ever for an event that has no
   * zone at all (12.3, 12.52 ruling 7). A stored zone is never replaced: MANUAL
   * because the organizer chose it, AUTO because replacing it would move the
   * event for anyone who already read it. Unsaved until they save, like every
   * other field.
   */
  useEffect(() => {
    if (!shouldApplyDeviceZone(fields.timezone)) return
    const tz = deviceZone()
    if (!tz) return
    setFields((f) => {
      const zoned = { ...f, timezone: tz, timezoneSource: timezoneSourceFor('device') }
      // A SAVED DATE IS NEVER SHOWN BLANK (§12.105 item 2): with a zone at
      // last, the stored date and times can be placed on the calendar.
      return storedTimes ? withStoredTimes(zoned, storedTimes, tz) : zoned
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `storedTimes` is
    // the page's, fixed for the life of this editor.
  }, [fields.timezone])

  // "Added by you" only for the host's own words (§12.127 detail 4, H-005).
  const additionalIsFlyers = additionalFromFlyer && fields.additionalInfo === initialFields.additionalInfo
  const steps = useMemo(
    () => editorSteps(fields, { hasCover, additionalOn, additionalFromFlyer: additionalIsFlyers, schedulingOn }),
    [fields, hasCover, additionalOn, additionalIsFlyers, schedulingOn],
  )
  /** The rail: the editing steps, then Publish - where the last "Save and continue" leads (C-11, H-029). */
  const railSteps = useMemo(() => [...steps, { id: 'publish' as const, label: 'Publish', help: '' }], [steps])
  const checklist = useMemo(() => checklistFor(fields), [fields])
  /**
   * THE SCHEDULE'S PLAN (G7): the dates the Scheduling step lists, the
   * summary Verify Details and the Publish card show. From the same planner,
   * limits and horizon the server recomputes at publish.
   */
  const repeating = schedulingOn && !repeatLocked && repeats(repeat)
  const seriesPlan = useMemo(
    () => (repeating ? repeatPlan(repeat, repeatFields, today) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- repeatFields is these four fields.
    [repeating, repeat, fields.date, fields.start, fields.end, fields.timezone, today],
  )
  /**
   * PUBLISHED: the host's schedule, shown locked, with the dates it made -
   * never "No sessions yet" (Jan 1). From the same planner; its horizon runs
   * from the schedule's own start, so the dates are the ones published.
   */
  const lockedPlan = useMemo(
    () => (repeatLocked && schedulingOn && repeats(repeat) ? repeatPlan(repeat, repeatFields, repeat.startsOn || undefined) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- repeatFields is these four fields.
    [repeatLocked, schedulingOn, repeat, fields.date, fields.start, fields.end, fields.timezone],
  )
  const summary = repeating ? scheduleSummary(repeat, seriesPlan) : null
  /** What still needs doing before the schedule can publish, in the step's own words. */
  const scheduleProblem = !repeating
    ? null
    : !seriesPlan
      ? 'Choose a schedule first.'
      // The planner's "not chosen yet" is already in the words of "Repeat until" (§12.248).
      : seriesPlan.errors[0]?.message
        ?? (seriesPlan.unresolved
          ? `${seriesPlan.unresolved} ${seriesPlan.unresolved === 1 ? 'session needs' : 'sessions need'} your attention`
          : seriesPlan.created.length === 0 ? 'Choose a schedule first.' : null)

  /**
   * A REFUSED SAVE IS NEVER SILENT (defect of 2026-12-10). The errors go to
   * the step that shows them under their fields - "Save and continue" pressed
   * on Tickets with a venue refusal lands on Verify Details, at Venue name -
   * and anything with no field on that screen is listed above the bottom bar.
   * A refusal that names no field at all is the failed-save notice.
   */
  function showRefusal(all: FieldError[]) {
    if (!all.length) {
      setSaveFailed(true)
      return
    }
    setErrors(all)
    setStep((now) => errorDestination(all, railSteps.map((s) => s.id), now))
    setScrollToError((n) => n + 1)
  }
  const elsewhere = unplacedErrors(errors, step)

  /** What a guest would see, from the form as typed (the shared renderer, M1-7). */
  /**
   * LIGHT OR DARK (§12.134): the host's own choice; else Light (R2, §12.250:
   * the flyer no longer sets the look, and no page has a glow).
   */
  const look = effectiveLook(fields.pageLook)
  const guestView = useMemo(
    () =>
      guestPageView(fields, {
        cover: currentFlyerUrl ? { url: currentFlyerUrl, width: null, height: null } : null,
        additionalOn,
        look,
        hostName,
      }),
    [fields, currentFlyerUrl, additionalOn, look, hostName],
  )
  /** "Choose your own" colours that do not read (R2, scope 5.3 and its appendix). */
  const colorProblems = pageColorProblems(fields)
  const colorNote = (field: 'pageTextColor' | 'pageCustomColor') =>
    colorProblems.filter((p) => p.field === field).map((p) => p.message).join(' ') || null

  /**
   * THE ZONE LIST IS BUILT AFTER MOUNT, ON PURPOSE.
   *
   * It comes from `Intl`, and Node's time zone data and Chromium's are not the
   * same list with the same names - so rendering it on the server and again in
   * the browser produced a hydration mismatch and React threw the whole tree
   * away and rebuilt it. Until the effect runs, the control holds exactly the
   * saved zone, which the server and the client both render identically.
   */
  const [zones, setZones] = useState<{ id: string; text: string }[]>([])
  useEffect(() => {
    // The stored zone is seeded in so it always has an option of its own: a
    // select whose value matches nothing displays the first entry instead, and
    // the next save would move the event to it.
    setZones(zoneOptions(undefined, initialFields.timezone || deviceZone()))
  }, [initialFields.timezone])
  /** "Eastern Time", as the Scheduling mockup names the zone; built after mount, like the zone list. */
  const zoneText = zones.length && fields.timezone ? zoneLabel(fields.timezone) : fields.timezone
  /** The Publish step's Scheduling card (V3Publish, V3PublishOpen). Null for a one-time event. */
  const publishSchedule = repeating
    ? {
        rule: summary?.rule ?? '',
        time: summary?.time ?? '',
        range: summary ? `${summary.range} · ${zoneText}` : zoneText,
        count: seriesPlan?.created.length ?? 0,
        sessions: (seriesPlan?.created ?? []).map((r) => ({
          key: `${r.ruleKey}|${r.slotDate}`,
          day: shortDay(r.slotDate),
          time: r.startsAt && fields.timezone
            ? shortRange(localClock(r.startsAt, fields.timezone), r.endsAt ? localClock(r.endsAt, fields.timezone) : '')
            : '',
        })),
        problem: scheduleProblem,
      }
    : null
  const errorFor = (field: string) => errors.find((e) => e.field === field)?.message ?? null
  const sectionErrors = errors.filter((e) => e.field.startsWith('details.sections') || e.field.startsWith('details.vipPackages'))
  const ticketErrors = errors.filter((e) => e.field.startsWith('details.ticketTypes'))

  function advance() {
    const order = railSteps.map((s) => s.id)
    const at = order.indexOf(step)
    if (at >= 0 && at < order.length - 1) setStep(order[at + 1])
  }
  /** The step after this one, as "Save and continue" goes (for "Schedule saved."). */
  function nextStep(): EditorStepId | null {
    const order = railSteps.map((s) => s.id)
    const at = order.indexOf(step)
    return at >= 0 && at < order.length - 1 ? order[at + 1] : null
  }
  // "Schedule saved." belongs to the step it was shown on (V3AfterContinue).
  useEffect(() => {
    if (scheduleSaved && step !== scheduleSaved.on) setScheduleSaved(null)
    if (step !== 'scheduling') setScheduleAttention(false)
  }, [step, scheduleSaved])

  /**
   * SCHEDULING, ADDED OR TAKEN OFF (G7). Added: its step opens, carried in
   * from Verify Details the first time (V3CarryIn); its state is kept for the
   * rest of the visit, so "Edit schedule" and Back never reset it (AC7, AC9).
   * Taken off: the step goes, the schedule is cleared, and the next save
   * clears what is stored.
   */
  function toggleScheduling() {
    // Published: the schedule is opened, never taken off or changed here.
    if (repeatLocked) {
      if (schedulingOn) setStep('scheduling')
      return
    }
    if (!schedulingOn) {
      setSchedulingOn(true)
      setRepeat((r) => (r.frequency === '' && !r.startsOn ? carryIn(repeatFields) : r))
      setStep('scheduling')
    } else {
      setSchedulingOn(false)
      setRepeat(NO_REPEAT)
      if (step === 'scheduling') setStep('details')
    }
  }

  /**
   * PUT the Sections step.
   *
   * It reports a failure and does NOT raise Board 3's "Your changes weren't
   * saved." - the caller decides what is true, because by the time this runs
   * the details may well have been saved (12.53, ruling 4).
   */
  async function saveSections(id: string, f: EditorFields = fields): Promise<boolean> {
    const res = await fetch(`/api/events/${id}/sections`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...sectionsBody(f), sectionsOn: f.sectionsOn }),
    })
    const body = await res.json().catch(() => null)
    const out = classifySave(res.status, body)
    if (out.kind === 'FIELD_ERRORS') {
      // Reached only after the details landed, so nothing else is refused.
      showRefusal(out.errors)
      return false
    }
    if (out.kind === 'GONE') {
      setGone(true)
      return false
    }
    return out.kind === 'SAVED'
  }

  /**
   * The event is authoritative: the changed scalars, then the sections.
   *
   * Each half answers for itself (ruling 4), so a sections failure after a
   * successful details write is reported as what it is. `skipped` is the retry
   * path: the details patch is empty because they already match the event, so
   * no PATCH is sent at all.
   */
  async function saveToEvent(
    id: string,
    baseline: EditorFields | null = savedFields,
    f: EditorFields = fields,
  ): Promise<{ details: SaveHalf; sections: SaveHalf }> {
    const patch = eventPatchBody(f, baseline)
    const plan = plannedRequests({
      patch,
      // The step lists' PUT also carries the ticket types (§12.127).
      sectionsOwed:
        f.sectionsOn || hadSections || (baseline?.sectionsOn ?? false) !== f.sectionsOn ||
        JSON.stringify(ticketTypesFromFields(f)) !== JSON.stringify(ticketTypesFromFields(baseline ?? EMPTY_FIELDS)),
    })
    const stop = { details: 'failed' as SaveHalf, sections: 'skipped' as SaveHalf }

    let details: SaveHalf = 'skipped'
    if (plan.includes('details')) {
      const res = await fetch(`/api/events/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
      const body = await res.json().catch(() => null)
      const out = classifySave(res.status, body)

      if (out.kind === 'FIELD_ERRORS') {
        showRefusal(out.errors)
        return stop
      }
      if (out.kind === 'GONE') {
        setGone(true)
        return stop
      }
      if (out.kind !== 'SAVED') {
        setSaveFailed(true)
        return stop
      }
      details = 'saved'
      // The details half is now what the event holds, whatever the sections do.
      setSavedFields(f)
    }

    let sections: SaveHalf = 'skipped'
    if (plan.includes('sections')) {
      sections = (await saveSections(id, f)) ? 'saved' : 'failed'
    }
    return { details, sections }
  }

  /**
   * Before conversion the draft takes the scalars AND the sections in one
   * request, so the two halves of the save stand or fall together.
   */
  async function saveToDraft(f: EditorFields = fields): Promise<{ details: SaveHalf; sections: SaveHalf }> {
    const res = await fetch(`/api/events/drafts/${draftId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(draftPatchBody(f)),
    })
    const body = await res.json().catch(() => null)
    const out = classifySave(res.status, body)
    const stop = { details: 'failed' as SaveHalf, sections: 'skipped' as SaveHalf }

    switch (out.kind) {
      case 'SAVED':
        // A complete save by the owner converted it: adopt the event id, and
        // every later save goes there.
        if (out.eventId) {
          setEventId(out.eventId)
          eventIdRef.current = out.eventId
        }
        setSavedFields(f)
        return { details: 'saved', sections: 'saved' }
      case 'RETARGET':
        // Converted by something else while this was in flight. Replay the
        // same payload - in full, with no baseline - against the event rather
        // than lose it.
        setEventId(out.eventId)
        eventIdRef.current = out.eventId
        return saveToEvent(out.eventId, null, f)
      case 'FIELD_ERRORS':
        showRefusal(out.errors)
        return stop
      case 'GONE':
        setGone(true)
        return stop
      default:
        setSaveFailed(true)
        return stop
    }
  }

  /**
   * ONE SAVE, TWO CALLERS. "Save and continue" takes the step with it;
   * leaving for the landing page does not, because the organizer is not going
   * to the next step - they are going out. It hands back what landed so the
   * caller can decide what that means (12.53 ruling 4; 12.60 ruling 5).
   */
  async function save(
    opts: { advanceAfter?: boolean } = {},
  ): Promise<{ details: SaveHalf; sections: SaveHalf } | null> {
    // NO REQUIRED FIELDS HERE (§12.116 ruling 7, §12.120). An organizer may
    // save and move on with the details incomplete; the event name, date and
    // start time are required only to PUBLISH (§12.106), where the Publish
    // checklist and the publish command enforce them. A value that is
    // invalid - not merely missing - is still refused at its field by the
    // server, as before.
    // AN UNFINISHED SCHEDULE DOES NOT CONTINUE (AC10): an unanswered
    // clock-change night, a refused ending or a schedule with no dates keeps
    // "Save and continue" on the Scheduling step. It is NEVER silent (§12.228):
    // stepRefusal (repeatState scheduleProblem) names the reason, the step shows it beside its field and
    // the effect above scrolls it into view. Leaving the editor still saves
    // what is there, as every step does.
    if (opts.advanceAfter !== false && step === 'scheduling' && repeating && stepRefusal(repeat, seriesPlan) !== null) {
      setScheduleAttention(true)
      setScrollToError((n) => n + 1)
      return null
    }
    // THE EVENT'S OWN DATE AND TIMES FOLLOW THE SCHEDULE (SCHEDULING-INTERFACE.md
    // item 17): the first session's. On the Scheduling step without a repeating
    // schedule, its Starts on and Session time are the event's date and times.
    let toSave = fields
    const first = repeating ? firstSessionFields(repeat, seriesPlan) : null
    // Never once published: a date's own date and times are not the schedule's.
    const own = !repeatLocked && !repeating && schedulingOn && step === 'scheduling' && parseYmd(repeat.startsOn)
      ? { date: repeat.startsOn, start: repeat.start, end: repeat.end }
      : null
    const from = first ?? own
    if (from && (from.date !== fields.date || from.start !== fields.start || from.end !== fields.end)) {
      toSave = { ...fields, date: from.date, start: from.start, end: from.end }
      setFields(toSave)
    }
    setErrors([])
    setSaveFailed(false)
    setSaved(false)
    setPartial(null)
    setSaving(true)
    try {
      // ONE PAGE STYLE PER SERIES (R2, scope 5.5): on a date of a series the
      // title font, the colours and Light / Dark are saved for every date at
      // once, on the series' own route - and then left out of the date's own
      // save, which the command would refuse.
      let baseline = savedFields
      const styleNow = JSON.stringify(pageStyleOf(fields))
      if (seriesId && styleNow !== JSON.stringify(pageStyleOf(savedFields))) {
        const res = await fetch(`/api/events/series/${seriesId}/page-style`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
          body: styleNow,
        })
        const body = await res.json().catch(() => null)
        const out = classifySave(res.status, body)
        if (out.kind === 'FIELD_ERRORS') {
          showRefusal(out.errors)
          return null
        }
        if (out.kind !== 'SAVED') {
          setSaveFailed(true)
          return null
        }
        const style = {
          titleFont: fields.titleFont, pageTheme: fields.pageTheme, pageCustomColor: fields.pageCustomColor,
          pageBackgroundColor: fields.pageBackgroundColor, pageBoxColor: fields.pageBoxColor, pageTextColor: fields.pageTextColor,
          pageLook: fields.pageLook,
        }
        baseline = { ...savedFields, ...style }
        setSavedFields((s) => ({ ...s, ...style }))
      }
      // LIGHT OR DARK, saved first and on its own route (§12.134). Only ever
      // the host's own choice; nothing here chooses for them.
      if (!seriesId && fields.pageLook && fields.pageLook !== savedFields.pageLook) {
        const res = await fetch(`/api/events/drafts/${draftId}/page-look`, {
          method: 'PUT',
          // One key per click: a retried request is the same command (§12.169).
          headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
          body: JSON.stringify({ look: fields.pageLook }),
        })
        if (!res.ok) {
          setSaveFailed(true)
          return null
        }
        const chosen = fields.pageLook
        setSavedFields((s) => ({ ...s, pageLook: chosen }))
      }
      const halves = eventId ? await saveToEvent(eventId, baseline, toSave) : await saveToDraft(toSave)
      // THE SCHEDULE (G7), after the details have landed, on its own route
      // (events.setSchedule). Sent whenever the event repeats (a draft's
      // ordinary save replaces its details document, so it is written again
      // each time) and once more when it stops repeating or Scheduling is taken
      // off. While a rule is missing something nothing is sent, so a choice is
      // never overwritten by a half-filled form.
      const wanted = schedulingOn && repeats(repeat) ? repeatBody(repeat, repeatFields) : null
      if (!repeatLocked && halves.details !== 'failed') {
        const hold = schedulingOn && repeats(repeat) && wanted === null
        if (!hold && (wanted !== null || savedRepeat !== 'null')) {
          const res = await fetch(`/api/events/drafts/${draftId}/schedule`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
            body: JSON.stringify({ schedule: wanted }),
          })
          if (!res.ok) {
            setSaveFailed(true)
            return null
          }
          setSavedRepeat(JSON.stringify(wanted))
        }
        if (!hold) setScheduleBaseline(JSON.stringify(wanted))
      }
      // What the organizer is told is computed from what actually landed
      // (12.53, ruling 4), never from one half of it.
      const feedback = saveFeedback(halves.details, halves.sections)
      if (feedback.showSaved) setSaved(true)
      if (feedback.message) setPartial(feedback.message)
      // THE HOST IS NOT PROMPTED (§12.162 to §12.164): "Save and continue"
      // goes to the next step in the host's own list - Tickets, Sections &
      // VIP, Additional Info, or Publish when nothing else remains. The "Is
      // this a free event?" pop-up is gone; RSVP or tickets are the host's
      // choice, added from "Add to your page".
      if (feedback.advance && opts.advanceAfter !== false) {
        // "Schedule saved." on the next step, then straight on - no review
        // screen between Scheduling and the next step (V3AfterContinue).
        const next = nextStep()
        if (step === 'scheduling' && wanted && seriesPlan?.created.length && next) {
          const created = seriesPlan.created
          setScheduleSaved({ text: `${created.length} sessions, ${dayRange(created[0].slotDate, created[created.length - 1].slotDate)}.`, on: next })
        }
        advance()
      }
      return halves
    } catch {
      setSaveFailed(true)
      return null
    } finally {
      setSaving(false)
    }
  }

  /**
   * IS ANYTHING UNSAVED? Asked of the save payloads, so it means "the server
   * does not hold this" rather than "a key was pressed": retyping a title as
   * it already was is not an edit, and neither is the quantity a new section
   * row is born with.
   */
  const dirty = useMemo(
    // The schedule counts as well (G7): leaving with an unsaved schedule saves it first.
    () => hasUnsavedEdits(fields, savedFields) || (!repeatLocked && JSON.stringify(scheduleWanted) !== scheduleBaseline),
    [fields, savedFields, repeatLocked, scheduleWanted, scheduleBaseline],
  )

  /**
   * CLOSING THE TAB, RELOADING, THE BACK BUTTON (12.60, ruling 5, as ruled).
   * The browser's own unsaved-changes prompt, armed only while something is
   * unsaved. A page cannot choose the words there - every browser shows its
   * own - so this is the one place in the editor the wording is not ours.
   */
  useEffect(() => {
    if (!shouldPromptOnUnload({ dirty, leaving })) return
    const ask = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      // Still required by Chrome and Safari to show the prompt at all.
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [dirty, leaving])

  /**
   * THE WORDMARK, which is the only way from here back to the landing page.
   *
   * "save auto": the step saves itself on the way out. If it cannot be saved
   * the organizer is warned FIRST and stays where their work is, with the
   * field errors the attempt produced already on the screen - never a silent
   * discard, and never a dialog asking them to decide something the editor
   * could simply have done.
   */
  /**
   * Leave for the main page, saving first (12.60, ruling 5).
   *
   * THE EVENT IS OPTIONAL because two controls lead here now: the wordmark,
   * which is a real link and must let a modifier click open a second tab, and
   * "Back" on the first step (12.87 finding 3), which is a button and has no
   * such case to answer.
   */
  async function leaveForLanding(e?: React.MouseEvent<HTMLAnchorElement>) {
    if (e) {
      // A modifier or middle click is the browser opening a second tab.
      // Nothing here is leaving, so nothing here needs saving.
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
      e.preventDefault()
    }
    if (saving) return
    if (planLeave({ dirty }) === 'LEAVE') return goToLanding()
    const halves = await save({ advanceAfter: false })
    if (halves && leaveAfterSave(halves) === 'LEAVE') return goToLanding()
    setLeavingFor('landing')
    setLeaveWarning(true)
  }

  function goToLanding() {
    setLeaveWarning(false)
    setLeaving(true)
    router.push('/events')
  }

  /**
   * SIGNING OUT IS LEAVING THE EDITOR (§12.60, as §12.66 reads it): the step
   * saves itself first, and a step that cannot be saved stops the sign-out and
   * warns instead - the organizer is not signed out of a session holding work
   * the server never got.
   *
   * Answering false calls the sign-out off; the menu closes and the warning is
   * on screen with the work still in the fields.
   */
  async function beforeSignOut(): Promise<boolean> {
    if (saving) return false
    if (planLeave({ dirty }) === 'LEAVE') return true
    const halves = await save({ advanceAfter: false })
    if (halves && leaveAfterSave(halves) === 'LEAVE') return true
    setLeavingFor('signout')
    setLeaveWarning(true)
    return false
  }

  /** "Leave without saving": finish the departure that raised the warning. */
  async function leaveWithoutSaving() {
    setLeaveWarning(false)
    setLeaving(true)
    if (leavingFor === 'signout') {
      await signOutAndLandOnEvents()
      return
    }
    router.push('/events')
  }

  /**
   * "Try again" (12.61, item 2): the same save, from the step they are still
   * on. It lands and the line goes; it fails and the line stays, with whatever
   * the attempt has to say about the fields underneath it.
   */
  async function retryFromWarning() {
    if (saving) return
    const halves = await save({ advanceAfter: false })
    if (halves && warningAfterRetry(halves) === 'DISMISS') setLeaveWarning(false)
  }

  /**
   * THE PAGE ADDRESS AS SHOWN (E1-2): the host's own typing once they type;
   * until then the name, made into an address when it makes a valid one
   * (R-3, R-4). An event already published shows its address.
   */
  const addressValue = publishedAddress ?? (addressTouched ? address : suggestVanityPath(fields.title) ?? '')

  /**
   * IS IT AVAILABLE (E1-1)? The shape rules answer at once, in the same
   * words publishing uses; a valid address is then asked about, briefly
   * debounced. Only on the Publish step, where the field is.
   */
  useEffect(() => {
    if (step !== 'publish' || publishedAddress) return
    if (!addressValue.trim()) {
      setAddressState({ kind: 'idle' })
      return
    }
    const local = checkVanityPath(addressValue)
    if (!local.ok) {
      setAddressState({ kind: 'refused', message: local.message })
      return
    }
    setAddressState({ kind: 'checking' })
    let cancelled = false
    const timer = window.setTimeout(async () => {
      try {
        const q = new URLSearchParams({ address: local.displayPath })
        if (eventIdRef.current) q.set('eventId', eventIdRef.current)
        const res = await fetch(`/api/vanity/check?${q}`)
        const body = await res.json().catch(() => null)
        if (cancelled) return
        if (body?.available) setAddressState({ kind: 'available', displayPath: body.displayPath })
        else if (typeof body?.message === 'string') setAddressState({ kind: 'refused', message: body.message })
        else setAddressState({ kind: 'idle' })
      } catch {
        if (!cancelled) setAddressState({ kind: 'idle' })
      }
    }, 350)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [step, addressValue, publishedAddress])

  /**
   * "PUBLISH EVENT" (E1-3). Nothing unfinished is sent: the checklist rows,
   * the address line and the sign-in card are the feedback, on this screen.
   * Otherwise: save what is on screen (a complete signed-in draft becomes its
   * event here), publish at the chosen address, and go to "Your event is
   * live!". A refusal lands where it belongs - the address on its field, a
   * missing detail on its row.
   */
  async function publishNow() {
    if (publishing || saving) return
    setPublishFailure(null)
    if (!signedIn || checklist.length) {
      setPublishAttention(true)
      return
    }
    // READABLE COLOURS (R2, scope 5.3 and its appendix): Publish is refused
    // until they read, in the words shown under the colour.
    if (colorProblems.length) {
      setPublishFailure(colorProblems.map((p) => p.message).join(' '))
      setOpenColors(true)
      return
    }
    const local = checkVanityPath(addressValue)
    if (!local.ok) {
      setAddressState({ kind: 'refused', message: local.message })
      document.getElementById('page-address')?.focus()
      return
    }
    setPublishing(true)
    try {
      const halves = await save({ advanceAfter: false })
      // A refused save has already moved to its field and said why (showRefusal).
      if (!halves || halves.details === 'failed' || halves.sections === 'failed') return
      const id = eventIdRef.current
      if (!id) {
        // Saved, but not yet an event. The checklist names what is missing;
        // when it names nothing, say so rather than turn nothing red.
        if (checklist.length) setPublishAttention(true)
        else setPublishFailure(NOT_READY_TO_PUBLISH)
        return
      }
      const res = await fetch(`/api/events/${id}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ displayPath: local.displayPath }),
      })
      const body = await res.json().catch(() => null)
      if (res.ok) {
        setLeaving(true)
        router.push(`/events/live/${id}`)
        return
      }
      const details: { field: string; message: string }[] = Array.isArray(body?.details) ? body.details : []
      const onAddress = details.find((d) => d.field === 'displayPath')
      if (onAddress) {
        setAddressState({ kind: 'refused', message: onAddress.message })
        return
      }
      const rows = details.filter((d) => ['title', 'startsAt', 'tickets', 'sections'].includes(d.field))
      if (rows.length) {
        // The rows turn red only where this screen's checklist agrees; a
        // refusal it does not show is stated in the server's own words.
        if (checklist.length) setPublishAttention(true)
        else setPublishFailure(rows.map((d) => d.message).join(' '))
        return
      }
      setPublishFailure(typeof body?.message === 'string' ? body.message : 'Your changes weren\u2019t saved.')
    } catch {
      setPublishFailure('Check your connection and try again.')
    } finally {
      setPublishing(false)
    }
  }

  /** "Finish" on a checklist row: to the step that completes it. */
  function finishRow(row: PublishRowId) {
    setPublishAttention(false)
    if (row === 'details') setStep('details')
    else if (row === 'sections') setStep('sections')
    else if (!fields.ticketsOn) toggleTickets()
    else setStep('tickets')
  }

  /**
   * "REMOVE SECTION" beside an added step's heading (§12.129 item 3): the same
   * as taking its chip off under "Add to your page", asking first where the
   * chip asks first.
   */
  function removeAddedStep(id: 'tickets' | 'sections' | 'additional') {
    if (id === 'tickets') {
      if (fields.ticketsOn) toggleTickets()
      return
    }
    if (id === 'sections') {
      if (stepHasEntries(fields)) setConfirmRemoveSections(true)
      else removeSectionsStep()
      return
    }
    setAdditionalOn(false)
    setStep('details')
  }

  if (gone) {
    // The same screen as the 404 route, header and all: the approved desktop
    // board has none, and the phone keeps the one it had.
    return (
      <EventsShell>
        <div className="mob-only" style={{ flexDirection: 'column' }}>
          <EventsHeader signedIn={signedIn} next="/events" />
        </div>
        <DraftUnavailable />
        <EventsFooter />
      </EventsShell>
    )
  }

  /** Take the Sections step off the page. The rows go with it. */
  function removeSectionsStep() {
    setFields((f) => ({ ...f, sectionsOn: false, sections: [], vipPackages: [] }))
    setConfirmRemoveSections(false)
    setStep('details')
  }

  /** What the collapsed Page colors row shows: the theme in force right now. */
  const currentTheme =
    fields.pageTheme === 'CUSTOM'
      ? { label: 'Your colour', a: fields.pageCustomColor, b: fields.pageBackgroundColor || OWN_DEFAULTS.background }
      : (THEMES.find((t) => t.id === fields.pageTheme) ?? THEMES[1])

  /**
   * TICKETS BY HAND (§12.124 T2), from "Add to your page". Added, it opens
   * with "This is a free event" unticked - nothing is assumed. Taken off, the
   * RSVP's "How many?" goes with it.
   */
  function toggleTickets() {
    if (!fields.ticketsOn) {
      setFields((f) => ({ ...f, ticketsOn: true, ticketsFree: false, capacity: '', ticketTypes: ticketRowsFor(true, f.ticketTypes) }))
      setStep('tickets')
      return
    }
    setFields((f) => ({ ...f, ticketsOn: false, ticketsFree: false, capacity: '', ticketTypes: [] }))
    if (step === 'tickets') setStep('details')
  }

  /**
   * DELETE THE DRAFT (§12.124 T3), once the host has confirmed. The server
   * decides whether this organizer may (owner only) and removes the stored
   * flyer with the row. On success there is nothing left to edit, so the
   * host goes to the main page with nothing to save on the way.
   */
  async function deleteThisDraft() {
    if (deleting) return
    setDeleting(true)
    setDeleteFailed(false)
    try {
      const res = await fetch(`/api/events/drafts/${draftId}`, { method: 'DELETE' })
      if (!res.ok) {
        setDeleteFailed(true)
        return
      }
      setConfirmDelete(false)
      setLeaving(true)
      router.push('/events')
    } catch {
      setDeleteFailed(true)
    } finally {
      setDeleting(false)
    }
  }

  /** How many "Add to your page" items are on, for the collapsed row. */
  const addedCount = (fields.ticketsOn ? 1 : 0) + (schedulingOn ? 1 : 0) + (fields.sectionsOn ? 1 : 0) + (additionalOn ? 1 : 0)

  const sections = fields.sections
  const setSection = (i: number, patch: Partial<EditorSection>) =>
    setFields((f) => ({ ...f, sections: f.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)) }))
  const setTicket = (i: number, patch: Partial<EditorTicketType>) =>
    setFields((f) => ({ ...f, ticketTypes: f.ticketTypes.map((t, j) => (j === i ? { ...t, ...patch } : t)) }))
  const setVip = (i: number, patch: Partial<EditorVipPackage>) =>
    setFields((f) => ({ ...f, vipPackages: f.vipPackages.map((v, j) => (j === i ? { ...v, ...patch } : v)) }))

  return (
    /* 1240, CENTRED - the mockup's own `wrapMax` for this screen (§12.55).
       The 250 and 340 columns keep their widths and the form takes what is
       left, which is how the screen was drawn; the bar is inside the wrap, as
       it is in the mockup. The `gone` branch above is NOT capped here: that is
       the missing-draft screen, which has a desktop board of its own. */
    <EventsShell maxWidth={EDITOR_CANVAS}>
      {/* FULL-SCREEN, OVER THE EDITOR (12.69, corrected by 12.83). Rendered
          at the top level so the backdrop covers the whole page rather than
          one column of it. */}
      {/* THE PHONE PREVIEW (§3.1; handoff §4; the mockup's wording): the
          guest page full-screen, labelled as a draft, with "Back to editing".
          The editor stays mounted underneath, so the step and the scroll
          position are exactly where the organizer left them. */}
      {previewOpen ? (
        <PhonePreview
          view={guestView}
          seriesDate={Boolean(seriesId)}
          onClose={() => {
            setPreviewOpen(false)
            window.setTimeout(() => previewButtonRef.current?.focus(), 0)
          }}
        />
      ) : null}
      {confirmDelete ? (
        <DeleteDraftDialog
          busy={deleting}
          failed={deleteFailed}
          onConfirm={() => void deleteThisDraft()}
          onCancel={() => {
            setConfirmDelete(false)
            setDeleteFailed(false)
          }}
        />
      ) : null}
      {confirmCancel && eventId ? (
        <CancelEventDialog
          eventId={eventId}
          onKeep={() => setConfirmCancel(false)}
          // The event page, which now says the event is cancelled (§12.233).
          onCancelled={() => window.location.assign(eventPageHref ?? '/events')}
        />
      ) : null}
      {flyerOpen && currentFlyerUrl ? (
        <FlyerViewer
          src={currentFlyerUrl}
          onClose={() => setFlyerOpen(false)}
          returnFocusTo={viewFlyerRef}
        />
      ) : null}
      <EventsHeader
        signedIn={signedIn}
        next={`/events/drafts/${draftId}`}
        onHome={(e) => void leaveForLanding(e)}
        email={email}
        onBeforeSignOut={beforeSignOut}
        extra={(() => {
          // A draft keeps "Draft options" exactly as before; a published or
          // closed event shows "Event options" with "Cancel event" (§12.230,
          // §12.233); a cancelled event shows neither.
          const which = topRightOptions({ signedIn: canOfferDelete({ signedIn }), eventStatus, publishedAddress })
          if (which === 'draft') return <DraftOptions name={fields.title} onStartOver={() => setConfirmDelete(true)} />
          if (which === 'event' && eventId) return <EventOptions name={fields.title} onCancelEvent={() => setConfirmCancel(true)} />
          return null
        })()}
      />

      {/* THE APPROVED DRAFT SCREEN (§12.56, ruling 2): 250px of steps and page
          style, the form, and 340px held open for the guest preview. The
          grid-areas and the 859px breakpoint are in events.css, copied from
          the mockup; below it the three columns become one and the step rail
          turns into a single scrolling row. */}
      {/* No guest page preview on the Scheduling step (§12.211, G7). */}
      <div className={step === 'scheduling' ? 'dr-grid dr-no-preview' : 'dr-grid'}>
        {/* ---- STEPS, and "Add to your page" beneath them (3.4) ---- */}
        <aside
          className="dr-steps"
          style={{ minWidth: 0, boxSizing: 'border-box', padding: '20px 16px 0', display: 'flex', flexDirection: 'column', gap: 4 }}
        >
          {/* THE STEPS, RESTYLED (§12.127 item 5; daali-ref-left-column-
              steps-chips.png): numbered steps joined by a dotted line, the
              current step marked and tagged "Current step". On a phone the
              rail is one scrolling row and the line and help lines go
              (events.css). */}
          <span style={{ padding: '0 4px 10px', fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', color: MUTED }}>
            STEPS
          </span>
          <nav aria-label="Steps" className="steps-list" style={{ padding: '0 0 4px' }}>
            {railSteps.map((s, i) => {
              const here = step === s.id
              const last = i === railSteps.length - 1
              return (
                <div key={s.id} className="step-item" style={{ display: 'flex', flexDirection: 'column', flex: 'none' }}>
                  <button
                    type="button"
                    onClick={() => setStep(s.id)}
                    aria-current={here ? 'step' : undefined}
                    style={{
                      textAlign: 'left', minHeight: 44, display: 'flex', alignItems: 'flex-start', gap: 12,
                      padding: '2px 4px', border: 'none', background: 'transparent',
                      font: 'inherit', color: INK, whiteSpace: 'nowrap', cursor: 'pointer',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: 26, height: 26, flex: 'none', borderRadius: '50%', boxSizing: 'border-box',
                        border: `2px solid ${here ? BLUE : '#A6A29A'}`, background: CARD,
                        color: here ? BLUE : MUTED, fontSize: 13, fontWeight: 700,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}
                    >
                      {here ? <CheckMark size={14} color={BLUE} /> : i + 1}
                    </span>
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 5, paddingTop: 2 }}>
                      <span style={{ fontSize: 16, fontWeight: here ? 800 : 600, color: here ? INK : MUTED }}>{s.label}</span>
                      {here ? (
                        <span
                          className="step-tag"
                          style={{
                            alignSelf: 'flex-start', background: '#E8EEFC', color: '#1E3A8A', borderRadius: 6,
                            padding: '3px 8px', fontSize: 12, fontWeight: 600,
                          }}
                        >
                          Current step
                        </span>
                      ) : null}
                      {s.help ? (
                        <span className="step-help" style={{ fontSize: 13, fontWeight: 400, color: MUTED }}>
                          {s.help}
                        </span>
                      ) : null}
                    </span>
                  </button>
                  {last ? null : (
                    <span
                      aria-hidden="true"
                      className="step-link"
                      style={{ width: 0, minHeight: 18, flex: 1, margin: '2px 0 2px 16px', borderLeft: '2px dotted #B5B1A8' }}
                    />
                  )}
                </div>
              )
            })}
          </nav>

          {/* ADD TO YOUR PAGE, WITH A COUNT (§12.127 item 5), as slim
              full-width rows (§12.209: the compact form, V4Rails). A row with
              a check mark is on the page; a row with a plus sign adds it
              (§12.127 small detail 3). Pressing an on-page row takes it off,
              as before - Sections & VIP asks first when it holds entries
              (12.53 ruling 5). Look only: the items, their order and what
              each does are unchanged. */}
          <div style={{ marginTop: 14, paddingTop: 16, borderTop: `1px solid ${EDGE}`, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, padding: '0 4px' }}>
              <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', color: MUTED }}>ADD TO YOUR PAGE</span>
              {addedCount > 0 ? (
                <span style={{ fontSize: 13, fontWeight: 400, color: MUTED }}>
                  {addedCount} added
                </span>
              ) : null}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '0 4px' }}>
              <AddChip label="Tickets" on={fields.ticketsOn} onClick={toggleTickets} />
              {/* SCHEDULING (G7; V4Rails): second, after Tickets. Once
                  published it stays listed and selected on every date when the
                  host chose it, and opens the schedule locked (Jan 1); it is
                  not offered on a published event that never had it. */}
              {startChoices.schedulingListed ? <AddChip label="Scheduling" on={schedulingOn} onClick={toggleScheduling} /> : null}
              <AddChip
                label="Sections & VIP"
                on={fields.sectionsOn}
                onClick={() => {
                  if (!fields.sectionsOn) {
                    setFields((f) => ({ ...f, sectionsOn: true }))
                    setStep('sections')
                  } else if (stepHasEntries(fields)) {
                    setStep('sections')
                    setConfirmRemoveSections(true)
                  } else {
                    removeSectionsStep()
                  }
                }}
              />
              <AddChip
                label="Additional Info"
                on={additionalOn}
                onClick={() => {
                  setAdditionalOn((on) => !on)
                  setStep('additional')
                }}
              />
            </div>
          </div>

          {/* BOARD 3. The sign-in prompt: unsigned organizers only, subtle,
              never blocking (12.49 ruling 3). The exact approved wording. */}
          {signedIn ? null : (
            <p style={{ margin: '10px 0 0', padding: '0 4px', fontSize: 13, lineHeight: 1.5, color: MUTED }}>
              Sign in to keep your draft and access it later.{' '}
              <Link
                href={`/sign-in?next=${encodeURIComponent(`/events/drafts/${draftId}`)}`}
                style={{ color: BLUE, fontWeight: 700 }}
              >
                Sign in
              </Link>
            </p>
          )}
        </aside>

        {/* ---- THE STEP ---- */}
        <main className="dr-main" style={{ minWidth: 0, boxSizing: 'border-box', padding: '24px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* THE SLIM WARNING (12.61, item 2), drawn from
              slim-warning-desktop-1440.png and slim-warning-phone-390.png.
              Above the step title, across the column, no outline: the form
              below it barely moves when it appears. Its two choices are text
              links, so "Save and continue" is still the only blue button on
              the screen - which is what the card it replaces got wrong. */}
          {leaveWarning ? (
            <div
              role="alert"
              className="warn-line"
              /* The row's direction, alignment and gap are in events.css, not
                 here: below 859px the links wrap under the message and align
                 with it, and an inline `alignItems` would outrank the media
                 query that does it. */
              style={{ background: WARN_BG, borderRadius: 12, padding: '10px 14px' }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <span
                  aria-hidden="true"
                  style={{
                    flex: 'none', width: 16, height: 16, borderRadius: '50%', background: WARN_MARK,
                    color: '#FFFFFF', fontSize: 11, fontWeight: 800, lineHeight: '16px',
                    textAlign: 'center',
                  }}
                >
                  !
                </span>
                <span style={{ fontSize: 15, fontWeight: 700, color: WARN_INK }}>{LEAVE_WARNING_TITLE}</span>
              </span>
              <span className="warn-actions" style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                <button
                  type="button"
                  onClick={() => void retryFromWarning()}
                  disabled={saving}
                  style={{
                    border: 'none', background: 'transparent', padding: 0, font: 'inherit',
                    fontSize: 15, fontWeight: 700, color: BLUE, cursor: 'pointer',
                  }}
                >
                  {LEAVE_WARNING_RETRY}
                </button>
                <button
                  type="button"
                  onClick={() => void leaveWithoutSaving()}
                  style={{
                    border: 'none', background: 'transparent', padding: 0, font: 'inherit',
                    fontSize: 15, fontWeight: 500, color: MUTED, textDecoration: 'underline',
                    cursor: 'pointer',
                  }}
                >
                  {LEAVE_WARNING_LEAVE}
                </button>
              </span>
            </div>
          ) : null}

          {/* "SCHEDULE SAVED." (V3AfterContinue): on the step "Save and
              continue" led to, in the editor's light blue with its check
              mark. No review screen sits between Scheduling and that step. */}
          {scheduleSaved && step === scheduleSaved.on ? (
            <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#E8EEFC', borderRadius: 8, padding: '12px 14px', fontSize: 14, color: INK }}>
              <span style={{ display: 'flex', flex: 'none' }}><CheckMark size={18} color={BLUE} /></span>
              <span><strong style={{ fontWeight: 600 }}>Schedule saved.</strong> {scheduleSaved.text}</span>
            </div>
          ) : null}

          {step === 'scheduling' && publishedSchedule && seriesId ? (
            <PublishedSchedule
              seriesId={seriesId}
              currentEventId={eventId}
              zoneText={zoneText}
              onCurrentMoved={() => window.location.reload()}
            />
          ) : step === 'scheduling' ? (
            <SchedulingStep
              value={repeat}
              // An answer given for one clock time never settles another (§12.248).
              onChange={(next) => setRepeat((prev) => keepValidAnswers(prev, next, repeatFields, today))}
              fields={repeatFields}
              plan={seriesPlan ?? lockedPlan}
              zoneText={zoneText}
              attention={scheduleAttention}
              locked={repeatLocked}
            />
          ) : null}

          {step === 'details' ? (
            <>
              {/* ABOVE THE STEP TITLE - M1a slice D1, to the boards 12.74
                  and 12.83. A limit stopped the reading, so there is no
                  reading to apply and no prompt. */}
              {notice ? <FlyerLimitNotice kind={notice} /> : null}
              {pending && !notice ? (
                // "Overwrite existing details?" - one prompt, every case (§12.125).
                <OverwriteDetailsPrompt
                  busy={applyingPlan}
                  onYes={() => void answerReplacement('REPLACE')}
                  onNo={() => void answerReplacement('KEEP')}
                  onClose={() => void answerReplacement(null)}
                />
              ) : null}

              <h1 style={{ margin: 0, fontSize: 30, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.02em', padding: '0 4px' }}>
                {/* NOTHING WAS READ, SO DO NOT SAY IT WAS (12.83, widened by
                    12.87 finding 2). The question is whether a READING filled
                    anything, not whether a cover exists: an unreadable flyer
                    has a cover and nothing else, and so does one a limit
                    refused. Derived from the draft, so every route in agrees. */}
                {firstStepHeading(hasCover && readingFilled)}
              </h1>
              {hasCover && readingFilled ? (
                <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: MUTED, padding: '0 4px' }}>
                  Double-check what we grabbed from your flyer. You can make adjustments here, or hit &rsquo;{UPLOAD_NEW_FLYER}&rsquo; if needed.
                </p>
              ) : null}

              {/* UNDER THE TITLE, ONCE (12.74, corrected by 12.83). The
                  approved board puts "View original flyer" here and nowhere
                  else - not inside the blue box, and not twice. */}
              {currentFlyerUrl ? (
                /* OUTLINED SECONDARY BUTTONS WITH ICONS (§12.127 item 3;
                   daali-ref-flyer-buttons-option1.png), under the heading. */
                <div style={{ padding: '2px 4px 0', display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    ref={viewFlyerRef}
                    onClick={() => setFlyerOpen(true)}
                    style={{ ...FLYER_BUTTON, color: INK }}
                  >
                    <EyeIcon size={16} color={MUTED} />
                    View original flyer
                  </button>

                  {/* NOT ON A LIMIT SCREEN (12.84). The approved boards show
                      "View original flyer" alone there - and offering another
                      scan to someone who has just been told they have none
                      left would be offering something that cannot happen. */}
                  {!notice ? (
                    <FlyerUpload
                      draftId={draftId}
                      liveEventId={liveFlyer && eventId ? eventId : undefined}
                      replacing
                      createDraft={async () => draftId}
                      onAttached={onFlyerReplaced}
                    >
                      {(openPicker, uploading) => (
                        <button
                          type="button"
                          onClick={openPicker}
                          disabled={uploading}
                          style={{ ...FLYER_BUTTON, color: BLUE }}
                        >
                          <UploadIcon size={16} color={BLUE} />
                          {uploading ? 'Reading your flyer...' : UPLOAD_NEW_FLYER}
                        </button>
                      )}
                    </FlyerUpload>
                  ) : null}
                </div>
              ) : null}

              <div style={card}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                  Event name
                  <input
                    type="text"
                    data-field="title"
                    value={fields.title}
                    onChange={(e) => set('title', e.target.value)}
                    style={{ ...input, fontWeight: 700 }}
                  />
                </label>
                <FieldNote message={errorFor('title')} />

                {/* NO "Date and time" HEADING, AND NO RULE ABOVE IT (12.64).
                    The mockup had both; Daaliyah removed the label, and the
                    line went with it because it existed only to introduce the
                    label. "Event name" is followed straight by "Date", then
                    "Starts" and "Ends", at every width. The card's own 14px
                    rhythm is what separates them now. */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {/* ONCE A REPEATING SCHEDULE IS SET (G7; V4EditorVerify): the
                      date and time come from Scheduling, so Date, Starts and
                      Ends give way to its one-line summary and "Edit
                      schedule", which opens the step as it is (AC9). The time
                      zone stays here. A one-time event sees the fields as
                      before. */}
                  {repeating ? (
                    <div data-schedule-summary style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <span style={label}>Date and time</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        <span style={{ color: BLUE, display: 'flex', flex: 'none' }}><CalendarMark /></span>
                        <div style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                          <span style={{ fontSize: 16, fontWeight: 600, color: INK }}>
                            {summary ? [summary.rule, summary.time].filter(Boolean).join(' · ') : 'Scheduling'}
                          </span>
                          <span style={{ fontSize: 13, color: summary && !scheduleProblem ? MUTED : WARN_INK }}>
                            {summary && !scheduleProblem
                              ? `${summary.count} ${summary.count === 1 ? 'session' : 'sessions'}, ${summary.range}`
                              : scheduleProblem}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setStep('scheduling')}
                          style={{ flex: 'none', minHeight: 44, padding: 0, border: 0, background: 'none', font: 'inherit', fontSize: 14, fontWeight: 600, color: BLUE, cursor: 'pointer' }}
                        >
                          Edit schedule
                        </button>
                      </div>
                    </div>
                  ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                    <label style={{ flex: '1 1 100%', display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                      Date
                      <input type="date" data-field="date" value={fields.date} onChange={(e) => set('date', e.target.value)} style={input} />
                      <FieldNote message={errorFor('date')} />
                    </label>
                    <label style={{ flex: '1 1 120px', display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                      Starts
                      <input type="time" data-field="start" value={fields.start} onChange={(e) => set('start', e.target.value)} style={input} />
                      <FieldNote message={errorFor('start')} />
                    </label>
                    <label style={{ flex: '1 1 120px', display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                      Ends
                      <input type="time" value={fields.end} onChange={(e) => set('end', e.target.value)} style={input} />
                    </label>
                  </div>
                  )}
                  <FieldNote message={errorFor('startsAt') ?? errorFor('endsAt')} />

                  <div style={{ background: SURFACE, borderRadius: 12, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                      Time zone
                      <select
                        value={fields.timezone}
                        onChange={(e) =>
                          setFields((f) =>
                            // Re-picking the zone it already has is not a
                            // change. Flipping the provenance on its own would
                            // be refused as a time zone change once a guest has
                            // RSVPed - over a selection that moved nothing.
                            e.target.value === f.timezone
                              ? f
                              : {
                                  ...f,
                                  timezone: e.target.value,
                                  // An explicit pick is MANUAL and is never
                                  // overwritten afterwards (12.5, C-2).
                                  timezoneSource: timezoneSourceFor('organizer'),
                                },
                          )
                        }
                        style={{ ...input, height: 48, padding: '0 10px' }}
                      >
                        {fields.timezone ? null : <option value="">Choose a time zone</option>}
                        {zones.length === 0 && fields.timezone ? (
                          <option value={fields.timezone}>{fields.timezone}</option>
                        ) : null}
                        {zones.map((z) => (
                          <option key={z.id} value={z.id}>{z.text}</option>
                        ))}
                      </select>
                    </label>
                    {/* No "ET" line beneath the field: the option now reads
                        "Eastern Time", so the short form would repeat it
                        (12.53, ruling 7). An immutability refusal can arrive
                        against either column, and both belong under this
                        control - they describe one decision. */}
                    <FieldNote message={errorFor('timezone') ?? errorFor('timezoneSource')} />
                    {repeating ? (
                      <span style={{ fontSize: 13, fontWeight: 400, lineHeight: 1.45, color: MUTED }}>
                        The date and time now come from Scheduling. The time zone is still set here.
                      </span>
                    ) : null}
                  </div>
                  {/* R1's "Does this event repeat?" has left Verify Details
                      (G7): Scheduling, from "Add to your page", replaces it. */}
                </div>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                  Venue name
                  <input
                    type="text"
                    value={fields.venueName}
                    onChange={(e) => set('venueName', e.target.value)}
                    style={{ ...input, fontWeight: 700 }}
                  />
                </label>
                <FieldNote message={errorFor('venueName')} />
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                  Address
                  <input
                    type="text"
                    value={fields.venueAddress}
                    onChange={(e) => set('venueAddress', e.target.value)}
                    placeholder="e.g., Rooftop at Peachtree, Atlanta, GA"
                    style={input}
                  />
                </label>
                <FieldNote message={errorFor('venueAddress')} />
                {/* "GET DIRECTIONS" IS OPTIONAL (§12.150 item 2): some events
                    have several venues. Beside the address, and only with one -
                    with no address the guest page has no link anyway. */}
                {fields.venueAddress.trim() ? (
                  <label
                    style={{
                      minHeight: 44, display: 'flex', alignItems: 'center', gap: 10, padding: '0 4px',
                      fontSize: 15, fontWeight: 500, color: MUTED, cursor: 'pointer', alignSelf: 'flex-start',
                    }}
                  >
                    <input
                      type="checkbox"
                      data-field="directionsOn"
                      checked={fields.directionsOn}
                      onChange={(e) => set('directionsOn', e.target.checked)}
                      style={{ width: 20, height: 20, margin: 0, accentColor: BLUE, flex: 'none' }}
                    />
                    Show &ldquo;Get directions&rdquo; on the event page
                  </label>
                ) : null}
                {/* DESCRIPTION (§12.113 D1-D3, placed below Address by
                    §12.120). Optional. It feeds "About this event" on the guest
                    page; Additional Info stays a separate step for supplemental
                    information. The reading does not fill it (D4 is a future
                    enhancement), so it starts empty after a flyer. */}
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                  Description
                  <textarea
                    data-field="description"
                    rows={5}
                    maxLength={DESCRIPTION_MAX}
                    value={fields.description}
                    onChange={(e) => set('description', e.target.value)}
                    style={{ ...input, height: 'auto', padding: '14px', resize: 'none', lineHeight: 1.5 }}
                  />
                </label>
                <FieldNote message={errorFor('description')} />
              </div>
            </>
          ) : null}

          {step === 'tickets' ? (
            <>
              {/* TICKETS, TO THE APPROVED DESIGN (3.2; TicketDesign.png;
                  §12.127 item 1). The quiet "This is a free event" checkbox at
                  the top of the SAME page as the ticket types. Ticked, the
                  ticket setup is hidden and RSVP with "How many?" is shown
                  (hiding accepted in place of greying out). Configured and
                  shown only: nothing is sold in M1a. */}
              <StepHeading title="Tickets" onRemove={() => removeAddedStep('tickets')} />
              <label
                style={{
                  minHeight: 44, display: 'flex', alignItems: 'center', gap: 10, padding: '0 4px',
                  fontSize: 15, fontWeight: 500, color: MUTED, cursor: 'pointer', alignSelf: 'flex-start',
                }}
              >
                <input
                  type="checkbox"
                  data-field="ticketsFree"
                  checked={fields.ticketsFree}
                  onChange={(e) => {
                    const free = e.target.checked
                    setFields((f) => ({
                      ...f,
                      ticketsFree: free,
                      capacity: free ? f.capacity : '',
                      ticketTypes: ticketRowsFor(!free, f.ticketTypes),
                    }))
                  }}
                  style={{ width: 20, height: 20, margin: 0, accentColor: BLUE, flex: 'none' }}
                />
                This is a free event
              </label>
              {/* "GUESTS CAN CHANGE OR CANCEL THEIR RSVP" (§12.158, §12.159;
                  T1): the host's choice, free or ticketed alike. On by
                  default; off, guests see their RSVP read-only and the server
                  refuses their changes. The host can still remove a guest. */}
              <label
                style={{
                  minHeight: 44, display: 'flex', alignItems: 'center', gap: 10, padding: '0 4px',
                  fontSize: 15, fontWeight: 500, color: MUTED, cursor: 'pointer', alignSelf: 'flex-start',
                }}
              >
                <input
                  type="checkbox"
                  data-field="guestChangesAllowed"
                  checked={fields.guestChangesAllowed}
                  onChange={(e) => set('guestChangesAllowed', e.target.checked)}
                  style={{ width: 20, height: 20, margin: 0, accentColor: BLUE, flex: 'none' }}
                />
                Guests can change or cancel their RSVP
              </label>

              {fields.ticketsFree ? (
                <div style={card}>
                  <span style={{ fontSize: 16, fontWeight: 700, color: INK }}>RSVP</span>
                  {/* "How many?" with the approved stepper. Blank until the
                      host gives it; the buttons move in 25s. */}
                  <div
                    style={{
                      background: SURFACE, borderRadius: 12, padding: '12px 14px', display: 'flex',
                      alignItems: 'center', justifyContent: 'space-between', gap: 12,
                    }}
                  >
                    <label htmlFor="rsvp-cap" style={{ fontSize: 14, fontWeight: 700, color: INK }}>
                      How many?
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <StepButton label="25 fewer" onClick={() => set('capacity', stepCapacity(fields.capacity, -1))}>
                        −
                      </StepButton>
                      <input
                        id="rsvp-cap"
                        type="number"
                        min={1}
                        inputMode="numeric"
                        value={fields.capacity}
                        onChange={(e) => set('capacity', e.target.value)}
                        style={{
                          ...input, width: 96, height: 44, padding: '0 10px', textAlign: 'center',
                          fontSize: 18, fontWeight: 800,
                        }}
                      />
                      <StepButton label="25 more" onClick={() => set('capacity', stepCapacity(fields.capacity, 1))}>
                        +
                      </StepButton>
                    </div>
                  </div>
                  <FieldNote message={errorFor('capacity')} />
                </div>
              ) : (
                <>
                  {fields.ticketTypes.map((t, i) => (
                    <div key={`tt-${i}`} style={card}>
                      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
                        <label style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                          Name (optional)
                          <input
                            type="text"
                            maxLength={TICKET_NAME_MAX}
                            value={t.name}
                            onChange={(e) => setTicket(i, { name: e.target.value })}
                            style={{ ...input, fontWeight: 700 }}
                          />
                        </label>
                        {/* Extra types have a trash can (3.2). */}
                        {i > 0 ? (
                          <button
                            type="button"
                            aria-label="Remove this ticket type"
                            onClick={() => setFields((f) => ({ ...f, ticketTypes: f.ticketTypes.filter((_, j) => j !== i) }))}
                            style={{
                              flex: 'none', width: 52, height: 52, borderRadius: 10, border: `1px solid ${EDGE}`,
                              background: CARD, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                            }}
                          >
                            <TrashIcon size={20} color={INK} />
                          </button>
                        ) : null}
                      </div>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                        Price per ticket ($)
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="Add ticket price"
                          value={t.price}
                          onChange={(e) => setTicket(i, { price: e.target.value })}
                          style={input}
                        />
                      </label>
                      <label style={{ minHeight: 44, display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, fontWeight: 500, color: MUTED, cursor: 'pointer', alignSelf: 'flex-start' }}>
                        <input
                          type="checkbox"
                          checked={t.earlyBird}
                          onChange={(e) =>
                            setTicket(i, e.target.checked ? { earlyBird: true } : { earlyBird: false, earlyBirdPrice: '', earlyBirdEndsOn: '' })
                          }
                          style={{ width: 20, height: 20, margin: 0, accentColor: BLUE, flex: 'none' }}
                        />
                        Early bird pricing
                      </label>
                      {t.earlyBird ? (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
                          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                            Early bird price ($)
                            <input
                              type="text"
                              inputMode="decimal"
                              value={t.earlyBirdPrice}
                              onChange={(e) => setTicket(i, { earlyBirdPrice: e.target.value })}
                              style={input}
                            />
                          </label>
                          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                            Ends
                            <input
                              type="date"
                              value={t.earlyBirdEndsOn}
                              onChange={(e) => setTicket(i, { earlyBirdEndsOn: e.target.value })}
                              style={input}
                            />
                          </label>
                        </div>
                      ) : null}
                      {/* "How many tickets?" starts BLANK (§12.127 detail 1). */}
                      <div
                        style={{
                          background: SURFACE, borderRadius: 12, padding: '12px 14px', display: 'flex',
                          alignItems: 'center', justifyContent: 'space-between', gap: 12,
                        }}
                      >
                        <label htmlFor={`tt-qty-${i}`} style={{ fontSize: 14, fontWeight: 700, color: INK }}>
                          How many tickets?
                        </label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <StepButton label="25 fewer tickets" onClick={() => setTicket(i, { quantity: stepTickets(t.quantity, -1) })}>
                            −
                          </StepButton>
                          <input
                            id={`tt-qty-${i}`}
                            type="number"
                            min={1}
                            inputMode="numeric"
                            value={t.quantity}
                            onChange={(e) => setTicket(i, { quantity: e.target.value })}
                            style={{ ...input, width: 96, height: 44, padding: '0 10px', textAlign: 'center', fontSize: 18, fontWeight: 800 }}
                          />
                          <StepButton label="25 more tickets" onClick={() => setTicket(i, { quantity: stepTickets(t.quantity, 1) })}>
                            +
                          </StepButton>
                        </div>
                      </div>
                    </div>
                  ))}
                  {ticketErrors.length ? (
                    <ul role="alert" style={{ margin: 0, paddingLeft: 18, fontSize: 14, color: INK }}>
                      {ticketErrors.map((e, i) => (
                        <li key={i}>{e.message}</li>
                      ))}
                    </ul>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setFields((f) => ({ ...f, ticketTypes: [...f.ticketTypes, { ...NEW_TICKET_ROW }] }))}
                    style={{
                      alignSelf: 'flex-start', height: 44, padding: '0 16px', borderRadius: 999,
                      border: `1.5px dashed ${INK}`, background: CARD, color: INK, font: 'inherit',
                      fontSize: 14, fontWeight: 700, cursor: 'pointer',
                    }}
                  >
                    + Add ticket type
                  </button>
                </>
              )}
            </>
          ) : null}

          {step === 'sections' ? (
            <>
              <StepHeading title="Sections & VIP" onRemove={() => removeAddedStep('sections')} />
              <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: MUTED, padding: '0 4px' }}>
                Set up group sections or standalone VIP packages with their own pricing.
              </p>
              {/* "CHOOSE WHAT YOU NEED" - the two cards of 3.3, as the mockup
                  draws them. NOTHING IS PRE-ADDED: "do not make sections the
                  default choice. let the host choose." */}
              <h2 style={{ margin: '6px 4px 0', fontSize: 18, fontWeight: 800, letterSpacing: '-0.01em' }}>
                Choose what you need
              </h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                <ChooseCard
                  icon="sections"
                  title="Sections"
                  line="Reserve booths, cabanas, or group areas with guest capacity and pricing."
                  action="+ Add section"
                  onAdd={() =>
                    setFields((f) => ({ ...f, sectionsOn: true, sections: [...f.sections, { ...NEW_SECTION_ROW }] }))
                  }
                />
                <ChooseCard
                  icon="vip"
                  title="VIP Packages"
                  line="Offer standalone VIP upgrades, bottle packages, or perks with their own price."
                  action="+ Add VIP package"
                  onAdd={() =>
                    setFields((f) => ({ ...f, sectionsOn: true, vipPackages: [...f.vipPackages, { ...NEW_VIP_ROW }] }))
                  }
                />
              </div>
              {sections.map((s, i) => (
                <div key={i} style={card}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                    Name · not shown to guests
                    <input type="text" value={s.name} onChange={(e) => setSection(i, { name: e.target.value })} style={input} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                    Number of guests
                    <input type="number" min={1} value={s.guests} onChange={(e) => setSection(i, { guests: e.target.value })} style={input} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                    Price
                    <input type="number" min={0} step="0.01" value={s.price} onChange={(e) => setSection(i, { price: e.target.value })} style={input} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                    How many?
                    <input type="number" min={1} value={s.quantity} onChange={(e) => setSection(i, { quantity: e.target.value })} style={input} />
                  </label>
                  <button
                    type="button"
                    onClick={() => setFields((f) => ({ ...f, sections: f.sections.filter((_, j) => j !== i) }))}
                    style={{
                      minHeight: 44, borderRadius: 10, border: `1px solid ${EDGE}`, background: CARD,
                      font: 'inherit', fontSize: 14, fontWeight: 600, color: INK, cursor: 'pointer',
                    }}
                  >
                    Remove this section
                  </button>
                </div>
              ))}
              {/* VIP PACKAGES (3.3; §12.116 r5; §12.120), after the section
                  rows, as the mockup orders them. Labels are the mockup's.
                  Information only: displayed, never sold. */}
              {fields.vipPackages.map((v, i) => (
                <div key={`vip-${i}`} style={card}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                    VIP package
                    <input type="text" maxLength={VIP_NAME_MAX} value={v.name} onChange={(e) => setVip(i, { name: e.target.value })} style={{ ...input, fontWeight: 700 }} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                    Description
                    <textarea
                      rows={3}
                      maxLength={VIP_DESCRIPTION_MAX}
                      value={v.description}
                      onChange={(e) => setVip(i, { description: e.target.value })}
                      style={{ ...input, height: 'auto', padding: '12px 14px', resize: 'none', lineHeight: 1.5 }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                    Price
                    <input type="number" min={0} step="0.01" value={v.price} onChange={(e) => setVip(i, { price: e.target.value })} style={input} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                    How many?
                    <input type="number" min={1} value={v.quantity} onChange={(e) => setVip(i, { quantity: e.target.value })} style={input} />
                  </label>
                  <button
                    type="button"
                    onClick={() => setFields((f) => ({ ...f, vipPackages: f.vipPackages.filter((_, j) => j !== i) }))}
                    style={{
                      minHeight: 44, borderRadius: 10, border: `1px solid ${EDGE}`, background: CARD,
                      font: 'inherit', fontSize: 14, fontWeight: 600, color: INK, cursor: 'pointer',
                    }}
                  >
                    Remove this VIP package
                  </button>
                </div>
              ))}
              {sectionErrors.length ? (
                <ul role="alert" style={{ margin: 0, paddingLeft: 18, fontSize: 14, color: INK }}>
                  {sectionErrors.map((e, i) => (
                    <li key={i}>{e.message}</li>
                  ))}
                </ul>
              ) : null}
              {/* 3.3: a step that is present must be completed, or removed.
                  Removing one that holds entered information asks first
                  (12.53, ruling 5); removing an empty one does not, because
                  there is no decision to make (ruling 7). */}
              <button
                type="button"
                onClick={() =>
                  stepHasEntries(fields)
                    ? setConfirmRemoveSections(true)
                    : removeSectionsStep()
                }
                style={{
                  minHeight: 44, border: 'none', background: 'transparent', font: 'inherit',
                  fontSize: 14, fontWeight: 600, color: MUTED, cursor: 'pointer',
                }}
              >
                Remove this step
              </button>
              {confirmRemoveSections ? (
                <div style={{ ...card, border: `2px solid ${INK}` }}>
                  <span style={{ fontSize: 16, fontWeight: 800 }}>Remove Sections &amp; VIP?</span>
                  <span style={{ fontSize: 14, color: MUTED }}>The sections you added will be removed from your page.</span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      onClick={removeSectionsStep}
                      style={{ flex: 1, height: 44, borderRadius: 10, border: 'none', background: BLUE, color: '#FFFFFF', font: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}
                    >
                      Remove
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveSections(false)}
                      style={{ flex: 1, height: 44, borderRadius: 10, border: `2px solid ${INK}`, background: CARD, color: INK, font: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}
                    >
                      Keep it
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}

          {step === 'additional' ? (
            <>
              <StepHeading title="Additional Info" onRemove={() => removeAddedStep('additional')} />
              <div style={card}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, ...label }}>
                  Anything else guests should know
                  <textarea
                    rows={6}
                    value={fields.additionalInfo}
                    onChange={(e) => set('additionalInfo', e.target.value)}
                    placeholder="Anything else guests should know. Try: All-white attire."
                    style={{ ...input, height: 'auto', padding: '14px', resize: 'none', lineHeight: 1.5 }}
                  />
                </label>
                <FieldNote message={errorFor('additionalInfo')} />
              </div>
            </>
          ) : null}

          {step === 'publish' ? (
            <PublishStep
              rows={checklist}
              title={fields.title}
              onFinish={finishRow}
              address={addressValue}
              onAddress={(v) => {
                setAddressTouched(true)
                setAddress(v)
              }}
              addressState={addressState}
              signedIn={signedIn}
              signInHref={`/sign-in?next=${encodeURIComponent(`/events/drafts/${draftId}?step=publish`)}`}
              publishedAt={publishedAddress}
              liveHref={publishedAddress ? `/${publishedAddress}` : null}
              attention={publishAttention}
              failure={publishFailure}
              schedule={publishSchedule}
              onEditSchedule={() => setStep('scheduling')}
            />
          ) : null}

          {/* 12.53 ruling 4. The details landed and the sections did not: the
              approved wording, and the section edits are still on the screen
              to retry. Never "nothing was saved", which was false. */}
          {/* A REFUSAL WITH NO FIELD ON THIS SCREEN (defect of 2026-12-10):
              listed here in plain words, so a press is never silent. */}
          {elsewhere.length ? (
            <div role="alert" style={{ ...card, border: `2px solid ${INK}`, gap: 4 }}>
              <span style={{ fontSize: 16, fontWeight: 800 }}>Your changes weren&rsquo;t saved.</span>
              {elsewhere.map((line) => (
                <span key={line} style={{ fontSize: 14, color: WARN_INK }}>{line}</span>
              ))}
            </div>
          ) : null}

          {partial ? (
            <div role="alert" style={{ ...card, border: `2px solid ${INK}`, gap: 4 }}>
              <span style={{ fontSize: 15, lineHeight: 1.5, fontWeight: 600 }}>{partial}</span>
            </div>
          ) : null}

          {/* BOARD 3. A failed save, for transport and unreadable-body
              failures only - a validation error is a field error. */}
          {saveFailed ? (
            <div role="alert" style={{ ...card, border: `2px solid ${INK}`, gap: 4 }}>
              <span style={{ fontSize: 16, fontWeight: 800 }}>Your changes weren&rsquo;t saved.</span>
              <span style={{ fontSize: 14, color: MUTED }}>Check your connection and try again.</span>
            </div>
          ) : null}

          {saved && !saveFailed && !partial ? (
            <span role="status" style={{ fontSize: 13, color: MUTED, textAlign: 'center' }}>Saved.</span>
          ) : null}
        </main>

        {/* ---- PAGE STYLE (12.18), in the left column as two collapsed rows
             (§12.56, ruling 2) ---- */}
        <aside
          className="dr-style"
          style={{ minWidth: 0, boxSizing: 'border-box', padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <span style={{ padding: '0 4px', fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', color: MUTED }}>
            PAGE STYLE
          </span>
          {/* LIGHT OR DARK (§12.134). Shown at once in the preview. Until the
              host picks, the page is Light (R2, §12.250); once picked, it
              stays. Only beside the three colour sets: with "Choose your own"
              the host's Background decides, so it is hidden, and the choice is
              kept for when a set is chosen again (scope 5.2). */}
          {fields.pageTheme === 'CUSTOM' ? null : (
          <div style={{ ...card, gap: 10 }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: INK }}>Page look</span>
            <div role="group" aria-label="Page look" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {(['LIGHT', 'DARK'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => set('pageLook', l)}
                  aria-pressed={look === l}
                  style={{
                    minHeight: 48, padding: '8px 12px', borderRadius: 12, cursor: 'pointer', font: 'inherit',
                    border: `2px solid ${look === l ? BLUE : EDGE}`, background: CARD, color: INK,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                    fontSize: 14, fontWeight: 700,
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: 18, height: 18, borderRadius: 6, border: '1px solid #C9C6BE',
                      background: l === 'DARK' ? '#0B0B0E' : '#F3F2EE',
                    }}
                  />
                  {l === 'LIGHT' ? 'Light' : 'Dark'}
                </button>
              ))}
            </div>
            <FieldNote message={errorFor('pageLook')} />
          </div>
          )}
          <div style={{ ...card, gap: 12 }}>
            <CollapsedRow
              title="Title font"
              open={openFont}
              onToggle={() => setOpenFont((v) => !v)}
              summary={
                <span style={{ fontSize: 13, fontWeight: 600, color: MUTED }}>
                  {FONTS.find((f) => f.id === fields.titleFont)?.label}
                </span>
              }
            />
            {/* Collapsed, the row already says which font is chosen; opened, the
                three previews are full-width rows - the sample on the left in
                its own face, the name on the right. Nothing is clipped at any
                width, which is what §12.53 ruling 2 asked for. */}
            {openFont ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {FONTS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => set('titleFont', f.id)}
                    aria-pressed={fields.titleFont === f.id}
                    style={{
                      textAlign: 'left', minHeight: 56, padding: '8px 14px', borderRadius: 12,
                      border: `2px solid ${fields.titleFont === f.id ? BLUE : EDGE}`, background: CARD,
                      color: INK, font: 'inherit', display: 'flex', justifyContent: 'space-between',
                      alignItems: 'center', gap: 10, cursor: 'pointer',
                    }}
                  >
                    <span style={{ fontFamily: f.family, fontSize: 22, fontWeight: f.weight, lineHeight: 1.1, letterSpacing: 0 }}>
                      Skyline
                    </span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: MUTED }}>{f.label}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div style={{ ...card, gap: 12 }}>
            <CollapsedRow
              title="Page colors"
              open={openColors}
              onToggle={() => setOpenColors((v) => !v)}
              summary={
                <>
                  <span aria-hidden="true" style={{ flex: 'none', display: 'flex', gap: 4 }}>
                    <Swatch color={currentTheme.a} size={16} />
                    <Swatch color={currentTheme.b} size={16} />
                  </span>
                  <span style={{ fontSize: 13, fontWeight: 600, color: MUTED }}>{currentTheme.label}</span>
                </>
              }
            />
            {openColors ? (
            <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFields((f) => ({ ...f, pageTheme: t.id }))}
                  aria-pressed={fields.pageTheme === t.id}
                  style={{
                    textAlign: 'left', minHeight: 64, padding: '10px 12px', borderRadius: 12,
                    border: `2px solid ${fields.pageTheme === t.id ? BLUE : EDGE}`, background: CARD,
                    color: INK, font: 'inherit', display: 'flex', flexDirection: 'column', gap: 8,
                    cursor: 'pointer',
                  }}
                >
                  <span aria-hidden="true" style={{ display: 'flex', gap: 6 }}>
                    <Swatch color={t.a} />
                    <Swatch color={t.b} />
                  </span>
                  <span style={{ fontSize: 13, fontWeight: 700 }}>{t.label}</span>
                </button>
              ))}
              {/* "CHOOSE YOUR OWN" (R2, §12.250; R2-8): a tile like the three
                  sets, and under it the host's four colours. */}
              <button
                type="button"
                data-choose-own
                onClick={() => setFields((f) => ({ ...f, pageTheme: 'CUSTOM' }))}
                aria-pressed={fields.pageTheme === 'CUSTOM'}
                style={{
                  textAlign: 'left', minHeight: 64, padding: '10px 12px', borderRadius: 12,
                  border: `2px solid ${fields.pageTheme === 'CUSTOM' ? BLUE : EDGE}`, background: CARD,
                  color: INK, font: 'inherit', display: 'flex', flexDirection: 'column', gap: 8,
                  cursor: 'pointer',
                }}
              >
                <span aria-hidden="true" style={{ display: 'flex', gap: 6 }}>
                  <Swatch color={fields.pageCustomColor} />
                  <Swatch color={fields.pageBackgroundColor || OWN_DEFAULTS.background} />
                </span>
                <span style={{ fontSize: 13, fontWeight: 700 }}>Choose your own</span>
              </button>
            </div>
            {fields.pageTheme === 'CUSTOM' ? (
              <div data-own-colors style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
                {([
                  { key: 'pageBackgroundColor', label: 'Background', fallback: OWN_DEFAULTS.background, note: null },
                  { key: 'pageBoxColor', label: 'Box', fallback: OWN_DEFAULTS.box, note: null },
                  { key: 'pageTextColor', label: 'Text', fallback: OWN_DEFAULTS.text, note: colorNote('pageTextColor') },
                  { key: 'pageCustomColor', label: 'Button', fallback: OWN_DEFAULTS.button, note: colorNote('pageCustomColor') },
                ] as const).map((c) => {
                  const value = (fields[c.key] as string | undefined) || c.fallback
                  return (
                    <label key={c.key} style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14, fontWeight: 700, color: INK, minWidth: 0 }}>
                      {c.label}
                      <span
                        style={{
                          display: 'flex', alignItems: 'center', gap: 6, height: 48, padding: '0 8px', borderRadius: 12,
                          border: `1px solid ${c.note ? WARN_INK : '#C9C6BE'}`, background: CARD, boxSizing: 'border-box',
                        }}
                      >
                        <input
                          type="color"
                          aria-label={c.label}
                          value={value}
                          onChange={(e) => {
                            const v = e.target.value
                            setFields((f) => ({ ...f, pageTheme: 'CUSTOM', [c.key]: v }))
                          }}
                          style={{ flex: 'none', width: 24, height: 24, border: 'none', padding: 0, background: 'transparent' }}
                        />
                        <span style={{ fontSize: 13, fontWeight: 500, color: MUTED, whiteSpace: 'nowrap' }}>{value.toUpperCase()}</span>
                      </span>
                      <FieldNote message={c.note} />
                    </label>
                  )
                })}
              </div>
            ) : null}
            </>
            ) : null}
            {/* The refusal belongs on the panel whether or not it is open: a
                field error inside a collapsed row is an error nobody sees. */}
            <FieldNote message={errorFor('pageCustomColor') ?? errorFor('pageTheme') ?? errorFor('titleFont')} />
          </div>
        </aside>

        {/* THE LIVE GUEST PAGE PREVIEW (§3.1, §12.55, §12.56 ruling 2;
            §12.114 items 1 and 6; §12.120). The shared renderer, drawn from the
            form AS TYPED, so every change shows at once with no save. In the
            mockup's phone frame at the mockup's scale. Inert: nothing in it
            submits. Below 859px it is not rendered; the phone has Preview. */}
        {step === 'scheduling' ? null : (
        <div className="dr-preview">
          <div style={{ position: 'sticky', top: 12, display: 'flex', flexDirection: 'column', gap: 8, padding: '24px 0 16px' }}>
            <span style={{ padding: '0 4px', fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', color: MUTED }}>
              GUEST PAGE PREVIEW
            </span>
            <div
              aria-label="Live preview of your guest page"
              style={{
                border: `8px solid ${INK}`, borderRadius: 36, background: guestView.theme.bg,
                maxHeight: 620, overflowY: 'auto',
              }}
            >
              <div style={{ zoom: 0.72 }}>
                <GuestPage view={guestView} layout="phone" seriesDate={Boolean(seriesId)} />
              </div>
            </div>
          </div>
        </div>
        )}

        {/* THE BOTTOM BUTTONS, across all three columns and on screen
            throughout (§12.56 ruling 2). On a phone, Preview takes Back's
            place (§3.1); on a desktop the preview is the right column, so
            Back keeps its slot there.

            NO WHITE STRIP AND NO TOP LINE (§12.62): the buttons sit directly
            on the page background. What replaces the strip is a FADE - the
            last ~28px above the buttons go from nothing to the page colour, so
            a field scrolling under them dissolves instead of sliding behind a
            white bar. Measured off no-strip-phone-390.png, where the fade runs
            about 25px and is complete just above the buttons.

            The fade is the bar's own padding, so the buttons do not move: they
            keep their 12px from the bottom of the screen and their sizes
            (§12.62 keeps both). `rgba(243, 242, 238, 0)` rather than
            `transparent`, which some engines interpolate through transparent
            BLACK and leave a grey haze in the middle of the gradient. */}
        <div
          className="dr-bar"
          style={{
            position: 'sticky', bottom: 0, zIndex: 5,
            background: `linear-gradient(to bottom, rgba(243, 242, 238, 0), ${PAGE} 28px, ${PAGE} 100%)`,
            padding: '28px 16px 12px', display: 'flex', justifyContent: 'center',
          }}
        >
          <div style={{ width: '100%', maxWidth: 560, display: 'flex', gap: 10 }}>
            {/* BACK NEVER DOES NOTHING (12.87 finding 3). On the first step
                it leaves for the main page, saving first - 12.60's
                leave-and-save. Everywhere else it steps back. It is no
                longer disabled anywhere, because both outcomes act. */}
            {/* On the Scheduling step there is no preview, so a phone shows
                Back instead (V2Phone*). */}
            {step === 'scheduling' ? null : (
            <button
              type="button"
              className="mob-only"
              ref={previewButtonRef}
              onClick={() => setPreviewOpen(true)}
              style={{
                flex: 1, height: 52, borderRadius: 12, border: `2px solid ${INK}`, alignItems: 'center',
                justifyContent: 'center', background: CARD, color: INK, font: 'inherit', fontSize: 15,
                fontWeight: 700, cursor: 'pointer',
              }}
            >
              Preview
            </button>
            )}
            <button
              type="button"
              className={step === 'scheduling' ? undefined : 'desk-only'}
              onClick={() => {
                const order = railSteps.map((s) => s.id)
                const at = order.indexOf(step)
                if (backAction(at) === 'leave-and-save') {
                  void leaveForLanding()
                  return
                }
                setStep(order[at - 1])
              }}
              style={{
                flex: 1, height: 52, borderRadius: 12, border: `2px solid ${INK}`, alignItems: 'center',
                justifyContent: 'center', background: CARD, color: INK, font: 'inherit', fontSize: 15,
                fontWeight: 700, cursor: 'pointer', ...(step === 'scheduling' ? { display: 'flex' } : {}),
              }}
            >
              Back
            </button>
            {/* NO DELETE HERE ANY MORE (§12.129 item 2): "Start over" in
                "Draft options", at the top right, replaces it. */}
            {step === 'publish' ? (
              /* PUBLISH EVENT (the mockup's bottom bar on the Publish step).
                 Never greyed out: pressed with something unfinished, the
                 rows above say what (E1-3, "clear feedback"). A published
                 event has nothing to publish. */
              publishedAddress ? null : (
                <button
                  type="button"
                  onClick={() => void publishNow()}
                  disabled={publishing || saving}
                  style={{
                    flex: 2, height: 52, borderRadius: 12, border: 'none', background: BLUE,
                    color: '#FFFFFF', font: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer',
                  }}
                >
                  {publishing ? 'Publishing…' : 'Publish event'}
                </button>
              )
            ) : step === 'scheduling' && publishedSchedule ? null : (
              /* No "Save and continue" on "Your schedule": every action there saves itself (§12.262). */
              <button
                type="button"
                onClick={() => void save()}
                disabled={saving}
                style={{
                  flex: 2, height: 52, borderRadius: 12, border: 'none', background: BLUE,
                  color: '#FFFFFF', font: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer',
                }}
              >
                {saving ? 'Saving…' : 'Save and continue'}
              </button>
            )}
          </div>
        </div>
      </div>

      <EventsFooter />
    </EventsShell>
  )
}

/** "Jan 5 to Jan 28, 2027", or "Dec 5, 2026 to Jan 28, 2027" (V3AfterContinue). */
function dayRange(a: string, b: string): string {
  const pa = parseYmd(a), pb = parseYmd(b)
  if (!pa || !pb) return `${a} to ${b}`
  const md = (p: { m: number; d: number }) => `${MONTHS[p.m - 1].slice(0, 3)} ${p.d}`
  return pa.y === pb.y ? `${md(pa)} to ${md(pb)}, ${pb.y}` : `${md(pa)}, ${pa.y} to ${md(pb)}, ${pb.y}`
}

/**
 * An added step's heading with "Remove section" beside it (§12.129 item 3;
 * daali-ref-draft-options-remove-section.png): a quiet trash can and the words,
 * at the right of the title.
 */
function StepHeading({ title, onRemove }: { title: string; onRemove: () => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '0 4px', flexWrap: 'wrap' }}>
      <h1 style={{ margin: 0, fontSize: 30, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.02em' }}>{title}</h1>
      <button
        type="button"
        onClick={onRemove}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 36, padding: '0 6px',
          border: 'none', background: 'transparent', color: MUTED, font: 'inherit', fontSize: 14,
          fontWeight: 600, cursor: 'pointer',
        }}
      >
        <TrashIcon size={16} color={MUTED} />
        Remove section
      </button>
    </div>
  )
}

function Swatch({ color, size = 22 }: { color: string; size?: number }) {
  return (
    <span
      style={{
        width: size, height: size, borderRadius: '50%', background: color,
        border: '1px solid #A6A29A', boxSizing: 'border-box',
      }}
    />
  )
}

/**
 * A collapsed panel header in the left rail.
 *
 * WHERE THE SUMMARY SITS DEPENDS ON THE WIDTH IT HAS. In the 250px rail there
 * is no room beside the title - "Page colors" alone takes half of it - so the
 * summary goes underneath; below the breakpoint, where this panel is full
 * width and the mockup's single line fits, it goes beside it. The summary is
 * written once and rendered in both places; CSS shows one and hides the other,
 * so assistive technology reads it once.
 */
function CollapsedRow({
  title, summary, open, onToggle, titleSize = 18,
}: {
  title: string
  summary: React.ReactNode
  open: boolean
  onToggle: () => void
  titleSize?: number
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="dr-row"
      style={{ minHeight: 48, border: 'none', background: 'transparent', padding: 0, font: 'inherit', color: INK, cursor: 'pointer' }}
    >
      <span className="dr-row-main">
        <span style={{ fontSize: titleSize, fontWeight: 800, letterSpacing: '-0.01em' }}>{title}</span>
        {summary ? (
          <span className="desk-only" style={{ alignItems: 'center', gap: 8, minWidth: 0 }}>{summary}</span>
        ) : null}
      </span>
      {summary ? (
        <span className="mob-only" style={{ alignItems: 'center', gap: 8, minWidth: 0 }}>{summary}</span>
      ) : null}
      <Chevron open={open} />
    </button>
  )
}

/** One side of the RSVP stepper. */
function StepButton({
  label, onClick, children,
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      style={{
        width: 44, height: 44, flex: 'none', borderRadius: 10, border: `1.5px solid ${INK}`,
        background: CARD, font: 'inherit', fontSize: 20, fontWeight: 700, color: INK,
        cursor: 'pointer',
      }}
    >
      {children}
    </button>
  )
}

/** The disclosure marker on a collapsed row: it turns over when it opens. */
function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={INK}
      strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"
      style={{ flex: 'none', transform: open ? 'rotate(180deg)' : 'rotate(0deg)' }}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}

/**
 * The line under a field that needs attention.
 *
 * THE SAME DARK RED AS "Your changes weren't saved." (12.88 item 2), at
 * REGULAR weight. In plain black at semibold it read as a label rather than
 * as something to fix - which is how "Add an event name." looked sitting
 * under an empty box. The colour is what carries the meaning here; the extra
 * weight was only making it look like more furniture.
 */
function FieldNote({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <span role="alert" style={{ fontSize: 13, fontWeight: 400, color: WARN_INK }}>
      {message}
    </span>
  )
}

/**
 * One of the two cards under "Choose what you need" (3.3), as the mockup draws
 * them: an icon, the name, the approved line, and the add button. `onAdd` null
 * shows the card with its button disabled.
 */
function ChooseCard({
  icon,
  title,
  line,
  action,
  onAdd,
}: {
  icon: 'sections' | 'vip'
  title: string
  line: string
  action: string
  onAdd: (() => void) | null
}) {
  return (
    <div
      style={{
        background: CARD, border: `1.5px solid ${FIELD_EDGE}`, borderRadius: 14, padding: '20px 18px',
        display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8,
      }}
    >
      <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        {icon === 'sections'
          ? <path d="M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M3 11h18v6H3zM6 17v2M18 17v2M8 11v3h8v-3" />
          : <path d="M6 4h12l3 5-9 11L3 9zM3 9h18M9 4l-1 5 4 11 4-11-1-5" />}
      </svg>
      <span style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.01em' }}>{title}</span>
      <span style={{ fontSize: 14, lineHeight: 1.5, color: MUTED }}>{line}</span>
      <button
        type="button"
        onClick={onAdd ?? undefined}
        disabled={!onAdd}
        style={{
          marginTop: 6, height: 44, padding: '0 18px', borderRadius: 999, border: `1.5px solid ${INK}`,
          background: CARD, color: INK, font: 'inherit', fontSize: 15, fontWeight: 700,
          cursor: onAdd ? 'pointer' : 'default', opacity: onAdd ? 1 : 0.45,
        }}
      >
        {action}
      </button>
    </div>
  )
}

/** The phone's full-screen guest page preview, labelled as a draft. */
function PhonePreview({ view, onClose, seriesDate = false }: { view: GuestPageView; onClose: () => void; seriesDate?: boolean }) {
  const back = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    back.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Guest page preview"
      style={{ position: 'fixed', inset: 0, zIndex: 60, overflowY: 'auto', background: view.theme.bg }}
    >
      <div
        style={{
          position: 'sticky', top: 0, zIndex: 1, background: INK, color: '#FFFFFF', padding: '10px 16px',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12,
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 700 }}>Preview · still a draft</span>
        <button
          type="button"
          ref={back}
          onClick={onClose}
          style={{
            flex: 'none', height: 44, padding: '0 14px', borderRadius: 10, border: 'none', background: '#FFFFFF',
            color: INK, font: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer',
          }}
        >
          Back to editing
        </button>
      </div>
      <GuestPage view={view} layout="phone" seriesDate={seriesDate} />
    </div>
  )
}

/** A check mark, drawn. */
function CheckMark({ size = 14, color = INK }: { size?: number; color?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

/** The guest page's calendar (guest-page.tsx CalendarIcon), drawn for the schedule summary. */
function CalendarMark({ size = 22 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
  )
}

/** A plus sign, drawn. */
function PlusMark({ size = 14, color = INK }: { size?: number; color?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

/**
 * One "Add to your page" item (§12.127 item 5), as a slim full-width row
 * (§12.209, the compact form): the name on the left; on the page, a check
 * mark on the right on the editor's light blue; not on it, a plus sign on
 * white. Only the app's existing colours: the light blue is the one the
 * "Current step" label already uses, the rest are chrome.tsx's tokens.
 */
function AddChip({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      style={{
        width: '100%', height: 40, padding: '0 12px', borderRadius: 8, boxSizing: 'border-box',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
        border: `1px solid ${on ? BLUE : EDGE}`, background: on ? '#E8EEFC' : CARD, color: INK,
        font: 'inherit', fontSize: 14, fontWeight: on ? 600 : 400, textAlign: 'left', cursor: 'pointer', whiteSpace: 'nowrap',
      }}
    >
      {label}
      {on ? <CheckMark size={16} color={BLUE} /> : <PlusMark size={16} color={MUTED} />}
    </button>
  )
}
