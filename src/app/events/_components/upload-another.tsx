'use client'

import { useRouter } from 'next/navigation'
import { BLUE } from './chrome'
import { FlyerUpload } from './flyer-upload'

/**
 * "Upload a different image" on the unreadable-flyer page - §12.87 finding 1.
 *
 * IT WENT STRAIGHT TO THE EDITOR. It was a plain link to the draft, so the
 * organizer was taken to an empty form without ever being asked for a file -
 * which is the opposite of what the button says. It now opens the file picker
 * and sends the chosen flyer through the ordinary path: uploading, reading,
 * and then the editor or back here.
 *
 * `replacing` IS NOT SET, and that is deliberate. It is what holds a reading
 * back for "Overwrite existing details?" (§12.125), and that question exists
 * to protect values the organizer already has. Here the flyer on the draft could
 * not be read, so there is nothing to protect - asking would be friction over
 * an empty form. The reading applies straight away and the editor opens
 * filled in, which is what the button promises.
 *
 * The cover is replaced either way: `replacing` governs the merge, not the
 * flyer.
 */
export function UploadAnotherFlyer({ draftId }: { draftId: string }) {
  const router = useRouter()

  return (
    <FlyerUpload
      draftId={draftId}
      createDraft={async () => draftId}
      onAttached={(result) => {
        // Unreadable again: stay here, with the new flyer. Anything else opens
        // the editor, where a limit refusal shows its own line.
        if (result.unreadable) {
          router.refresh()
          return
        }
        const notice =
          result.refusal?.kind === 'DAILY_SCANS' || result.refusal?.kind === 'SPEND_CEILING'
            ? `?notice=${result.refusal.kind}`
            : ''
        router.push(`/events/drafts/${result.draftId}${notice}`)
      }}
    >
      {(openPicker, uploading) => (
        <button
          type="button"
          onClick={openPicker}
          disabled={uploading}
          style={{
            minHeight: 54, display: 'inline-flex', alignItems: 'center', padding: '0 30px',
            borderRadius: 999, border: 'none', background: BLUE, color: '#fff',
            font: 'inherit', fontSize: 17, fontWeight: 700,
            cursor: uploading ? 'default' : 'pointer',
          }}
        >
          {uploading ? 'Uploading…' : 'Upload a different image'}
        </button>
      )}
    </FlyerUpload>
  )
}
