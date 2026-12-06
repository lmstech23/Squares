/**
 * Where a flyer's bytes live - M1a slice D1 (the approved plan 1, 12.72).
 *
 * TWO IMPLEMENTATIONS BEHIND ONE INTERFACE, chosen by one setting:
 *
 *   DAALI_FLYER_STORE=local      a gitignored folder on this computer. NO
 *                                CREDENTIAL OF ANY KIND
 *   DAALI_FLYER_STORE=supabase   the private dev bucket. D1 does not use it,
 *                                and creating that bucket is NOT AUTHORIZED
 *                                (12.81). The branch exists so the interface is
 *                                honest about what comes next; it refuses
 *                                rather than guessing at a bucket name.
 *
 * LOCAL IS NOT A WEAKER TEST, and this is the reason the plan chose it: the
 * access rule - owner always, stranger 404, everyone once published - lives in
 * Daali's own route, not in the bucket's policies. Testing on local disk
 * exercises the real rule. What it does not exercise is the bucket's own
 * configuration, which no browser session could show anyway.
 *
 * THE FOLDER IS OUTSIDE `public/`. Next.js serves `public/` as static files, so
 * a flyer placed there would be readable by anyone who guessed the name - which
 * is precisely the "unguessable address is not access protection" failure the
 * approved plan exists to avoid. There is no URL that reaches a flyer except
 * `/f/<flyerId>`, which authorises every request.
 */

import { mkdir, readFile, writeFile, unlink } from 'fs/promises'
import { dirname, join, resolve, sep } from 'path'
import { FORMAT_EXTENSION, type FlyerFormat } from '@/domain/flyer/fileChecks'

export const STORE_ENV = 'DAALI_FLYER_STORE'
export const LOCAL_DIR_ENV = 'DAALI_FLYER_LOCAL_DIR'
/** Relative to the working directory, and gitignored. */
export const DEFAULT_LOCAL_DIR = '.local-flyers'

export type EnvLike = Record<string, string | undefined>

export interface FlyerStore {
  readonly kind: 'local' | 'supabase'
  put(path: string, bytes: Uint8Array, format: FlyerFormat): Promise<void>
  get(path: string): Promise<Uint8Array | null>
  remove(path: string): Promise<void>
}

/**
 * The object path for a flyer. `flyers/<flyerId>.<ext>`.
 *
 * The id is the only variable part, and it is a cuid the caller minted - never
 * anything a visitor supplied. `storagePathIsSafe` below is the belt to that
 * brace.
 */
export function storagePathFor(flyerId: string, format: FlyerFormat): string {
  return `flyers/${flyerId}.${FORMAT_EXTENSION[format]}`
}

/**
 * Is this path one Daali wrote, rather than one a request steered?
 *
 * The stored path comes out of the database, so this should never fail - which
 * is why it is checked: a path traversal that can only arrive through a
 * compromised row is still worth refusing at the filesystem boundary rather
 * than discovering later.
 */
export function storagePathIsSafe(path: string): boolean {
  return /^flyers\/[A-Za-z0-9_-]+\.(jpg|png|webp)$/.test(path)
}

class LocalFlyerStore implements FlyerStore {
  readonly kind = 'local' as const
  /** A plain field, not a parameter property: the test runner strips types
   *  rather than compiling them, and parameter properties need a compiler. */
  private readonly root: string

  constructor(root: string) {
    this.root = root
  }

  private full(path: string): string {
    if (!storagePathIsSafe(path)) throw new Error('refusing an unexpected flyer path')
    const full = resolve(join(this.root, path))
    // Belt and brace: the resolved path must still be under the root.
    if (!full.startsWith(resolve(this.root) + sep)) {
      throw new Error('refusing a flyer path outside the store')
    }
    return full
  }

  async put(path: string, bytes: Uint8Array): Promise<void> {
    const full = this.full(path)
    await mkdir(dirname(full), { recursive: true })
    await writeFile(full, bytes)
  }

  async get(path: string): Promise<Uint8Array | null> {
    try {
      return new Uint8Array(await readFile(this.full(path)))
    } catch (err) {
      if ((err as { code?: string }).code === 'ENOENT') return null
      throw err
    }
  }

  async remove(path: string): Promise<void> {
    try {
      await unlink(this.full(path))
    } catch (err) {
      if ((err as { code?: string }).code !== 'ENOENT') throw err
    }
  }
}

/**
 * The store this process uses.
 *
 * FAILS CLOSED ONTO LOCAL. An absent or unrecognised setting gives the local
 * folder, never a remote bucket: the failure mode of a typo must be "nothing
 * left this computer".
 */
export function flyerStore(env: EnvLike = process.env): FlyerStore {
  if (env[STORE_ENV] === 'supabase') {
    // 12.81 does not authorize creating the bucket. Refusing here, by name, is
    // more useful than a 404 from a bucket that does not exist.
    throw new Error(
      'The Supabase flyer bucket is not authorized yet (addendum 12.81). ' +
        `Set ${STORE_ENV}=local, which needs no credential.`,
    )
  }
  return new LocalFlyerStore(env[LOCAL_DIR_ENV] ?? DEFAULT_LOCAL_DIR)
}
