/**
 * Development-only extraction diagnostics - §12.105 item 2.
 *
 * WHY THIS EXISTS. Flyer 01 of hands-on testing showed Date, Starts and Ends
 * blank, and the raw reading had been kept nowhere, so an AI extraction error
 * could not be told from a Daali interpretation error. One file per reading now
 * records, side by side: what the model returned, what Daali made of it, what
 * reached the draft, how long it took and what it cost.
 *
 * OFF BY DEFAULT, AND ONLY IN DEVELOPMENT. Both must hold:
 *
 *   DAALI_EXTRACTION_DIAGNOSTICS=on       in .env (any other value is off)
 *   NODE_ENV=development                  i.e. `next dev`; never a build
 *
 * WHERE. `DAALI_EXTRACTION_DIAGNOSTICS_DIR` if set, else
 * `<home>/daali-extraction-diagnostics`. A folder INSIDE the repository is
 * refused and nothing is written, so a record can never be committed.
 *
 * WHAT IS NEVER WRITTEN. No key, no authorization header, no request or
 * response headers, no image bytes, no cookie, no IP address, no draft token.
 * The record is assembled field by field from the allowlist in
 * `DiagnosticRecord` - nothing is copied wholesale from a request.
 *
 * RETENTION. Every write first removes records older than RETENTION_DAYS, then
 * the oldest beyond MAX_RECORDS. Deleting the folder removes everything; the
 * recorder recreates it on the next reading.
 *
 * NEVER IN THE WAY. A failure here is logged as one line, without content, and
 * the upload carries on exactly as if diagnostics were off.
 */

import { mkdir, readdir, stat, unlink, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'

export const DIAGNOSTICS_ENV = 'DAALI_EXTRACTION_DIAGNOSTICS'
export const DIAGNOSTICS_DIR_ENV = 'DAALI_EXTRACTION_DIAGNOSTICS_DIR'
export const RETENTION_DAYS = 14
export const MAX_RECORDS = 200

type EnvLike = Record<string, string | undefined>

/**
 * The folder to write to, or null when diagnostics are off.
 *
 * `repoRoot` is the application's own directory (`process.cwd()` for the
 * server); a target equal to it or inside it is refused.
 */
export function diagnosticsDir(env: EnvLike = process.env, repoRoot: string = process.cwd()): string | null {
  if ((env[DIAGNOSTICS_ENV] ?? '').trim().toLowerCase() !== 'on') return null
  if (env.NODE_ENV !== 'development') return null
  const chosen = (env[DIAGNOSTICS_DIR_ENV] ?? '').trim() || path.join(homedir(), 'daali-extraction-diagnostics')
  const dir = path.resolve(chosen)
  if (isInside(dir, path.resolve(repoRoot))) return null
  return dir
}

function isInside(child: string, parent: string): boolean {
  const rel = path.relative(parent.toLowerCase(), child.toLowerCase())
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

/** One reading. Every key is named here; nothing else can be written. */
export type DiagnosticRecord = {
  recordedAt: string
  draftId: string
  flyerId: string
  /** "stand-in", or the model's provider and id. */
  model: { reader: 'real' | 'stand-in'; provider: string | null; id: string | null }
  /** What happened, in one word. */
  outcome: 'applied' | 'pending' | 'unreadable' | 'refused' | 'failed'
  /** The model's structured output before Daali parsed it. */
  rawExtraction: unknown
  /** The same output after Daali's parsing (`extraction.ts`). */
  parsedExtraction: unknown
  /** What Daali made of it: editor values, date decision, doors, time zone. */
  normalized: unknown
  /** The draft's columns after the reading, read back from the database. */
  persisted: unknown
  timing: { aiProcessingMs: number | null; totalUploadMs: number }
  cost: { reservedMicros: number; actualMicros: number; actualUsd: string; usage: unknown }
}

/**
 * Write one record. Resolves whether or not it succeeded; never throws.
 */
export async function recordReading(
  record: DiagnosticRecord,
  env: EnvLike = process.env,
  repoRoot: string = process.cwd(),
  now: Date = new Date(),
): Promise<string | null> {
  const dir = diagnosticsDir(env, repoRoot)
  if (!dir) return null
  try {
    await mkdir(dir, { recursive: true })
    await prune(dir, now)
    const stamp = now.toISOString().replace(/[:.]/g, '-')
    const safeDraft = record.draftId.replace(/[^A-Za-z0-9_-]/g, '')
    const file = path.join(dir, `${stamp}-${safeDraft}.json`)
    await writeFile(file, JSON.stringify(record, null, 2) + '\n', { encoding: 'utf8', flag: 'wx' })
    return file
  } catch (err) {
    console.warn('[diagnostics] could not write a record:', (err as NodeJS.ErrnoException).code ?? 'error')
    return null
  }
}

/** Remove records past retention, then the oldest beyond the cap. */
export async function prune(dir: string, now: Date = new Date()): Promise<number> {
  const names = (await readdir(dir)).filter((n) => n.endsWith('.json'))
  const cutoff = now.getTime() - RETENTION_DAYS * 86_400_000
  const files: { name: string; at: number }[] = []
  for (const name of names) {
    const s = await stat(path.join(dir, name)).catch(() => null)
    if (s) files.push({ name, at: s.mtimeMs })
  }
  files.sort((a, b) => a.at - b.at)
  let removed = 0
  const keep: typeof files = []
  for (const f of files) {
    if (f.at < cutoff) {
      await unlink(path.join(dir, f.name)).catch(() => {})
      removed++
    } else keep.push(f)
  }
  // Leave room for the record about to be written.
  const excess = keep.length - (MAX_RECORDS - 1)
  for (let i = 0; i < excess; i++) {
    await unlink(path.join(dir, keep[i].name)).catch(() => {})
    removed++
  }
  return removed
}
