'use client'

import { useState } from 'react'
import { INK } from './chrome'

/** "Copy link", which changes to "Copied" (§3.9). */
export function CopyLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(`${window.location.origin}${path}`)
          setCopied(true)
          window.setTimeout(() => setCopied(false), 2400)
        } catch {
          // Clipboard refused (an insecure context): the address is on screen.
        }
      }}
      style={{
        flex: 'none', height: 46, padding: '0 18px', borderRadius: 999, border: `1.5px solid ${INK}`,
        background: '#FFFFFF', color: INK, font: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer',
      }}
    >
      {copied ? 'Copied' : 'Copy link'}
    </button>
  )
}
