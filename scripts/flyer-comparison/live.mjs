/**
 * The model comparison, live - M1a slice D2, prepared under §12.89 item b.
 *
 * NOTHING HERE HAS BEEN RUN. §12.89 keeps real API calls an authorization
 * Daaliyah gives, and it has not been given. This file exists so that when it
 * is, the run is one command and not a build.
 *
 * IT CALLS THE PRODUCT'S OWN READER. `ClaudeFlyerReader` and
 * `downsampleForReader` are the same modules the upload route uses, so the
 * comparison measures what an organizer would actually get - not a second
 * implementation that agrees with the first until it does not. §12.72 requires
 * "the same 28 flyers, the same extraction requirements, the same instructions
 * - the only variable is the model", and the only way to be sure of that is to
 * have one implementation.
 *
 * THE POPULATION LAYER IS DAALI'S RULE, NOT THE MODEL'S. §12.81 scores
 * extraction and population separately, so the date that reaches the field is
 * computed by `planEditorValues` - the product's own function - over whatever
 * the model extracted. A model is then never blamed for Daali's rule, nor
 * credited for it.
 *
 * THREE INDEPENDENT STOPS ON SPENDING, and each is checked before a call:
 *
 *   1. Daaliyah's authorization      DAALI_REAL_API_CALLS_AUTHORIZED=yes
 *   2. the run's own budget          --budget, defaulting to the $5 ceiling
 *   3. the shared daily ledger       the same row the app's $5/day uses
 *
 * The third is what keeps "the $5 daily spending ceiling is enforced" true
 * across both: a comparison run and an organizer's uploads draw on one number,
 * so the run cannot quietly spend the day's allowance out from under the app.
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'

import { ClaudeFlyerReader } from '@/lib/flyer/claudeReader'
import { downsampleForReader } from '@/lib/flyer/downsample'
import { checkFlyerFile } from '@/domain/flyer/fileChecks'
import { planEditorValues } from '@/domain/flyer/readingPlan'
import {
  API_KEY_ENV,
  CANDIDATE_MODELS,
  LIVE_AUTHORIZED_ENV,
  apiKeyPresent,
  realCallsAuthorized,
} from '@/domain/flyer/readerConfig'
import { costMicros, reservationMicros } from '@/domain/flyer/providers'
import { readinessFor } from '@/domain/flyer/providerReadiness'
import { readerForModel } from '@/lib/flyer/providerReaders'

/**
 * Where a run's raw readings are kept.
 *
 * EVERY READING IS SAVED, AND THAT IS NOT A CONVENIENCE. A run spends real
 * money against a $5 day; a report that printed some numbers and threw the
 * readings away would mean paying again to answer "what did Haiku actually say
 * about flyer12?" - which is exactly the question a review of accuracy and
 * invented detail has to ask. `--rescore` then re-renders the whole report
 * from these files for nothing.
 *
 * OUTSIDE THE REPOSITORY, like the flyers themselves. A reading is the text
 * off Daaliyah's own flyers, and §12.84 keeps those out of the repository.
 */
export function defaultOutDir(now = new Date()) {
  const day = now.toISOString().slice(0, 10)
  return `C:/Users/dtate/daali-backups/flyer-comparison-${day}`
}

export async function saveReadings(dir, model, readings, meta) {
  await mkdir(dir, { recursive: true })
  const file = join(dir, `readings-${model.id}.json`)
  await writeFile(
    file,
    JSON.stringify(
      {
        model,
        ...meta,
        readings: Object.fromEntries(readings),
      },
      null,
      2,
    ),
    'utf8',
  )
  return file
}

/** Read a saved run back, for `--rescore`. */
export function loadSavedRuns(dir) {
  const out = []
  for (const name of readdirSync(dir).filter((f) => /^readings-.*\.json$/.test(f)).sort()) {
    const saved = JSON.parse(readFileSync(join(dir, name), 'utf8'))
    out.push({ model: saved.model, readings: new Map(Object.entries(saved.readings)), meta: saved })
  }
  return out
}

/** A typical reading, for projecting what a run will cost before it starts. */
export const TYPICAL_USAGE = { inputTokens: 3_600, outputTokens: 1_200 }

/**
 * What the run will cost, both ways.
 *
 * BOTH NUMBERS ARE PRINTED because they answer different questions: `reserved`
 * is the most the run can cost and is what the budget is checked against,
 * `typical` is what it will probably cost. Quoting only the second is how a
 * run stops halfway through.
 */
export function projectCost(flyerCount, models = CANDIDATE_MODELS) {
  let reserved = 0
  let typical = 0
  for (const model of models) {
    reserved += reservationMicros(model) * flyerCount
    typical += costMicros(TYPICAL_USAGE, model) * flyerCount
  }
  return { reserved, typical }
}

export const dollars = (micros) => {
  const value = micros / 1_000_000
  // Four decimals under a cent, so a validation run on two flyers does not
  // print "$0.00" and read as free.
  return `$${value !== 0 && Math.abs(value) < 0.01 ? value.toFixed(4) : value.toFixed(2)}`
}

/**
 * May a live run start at all?
 *
 * THE SAME TWO FUNCTIONS THE PRODUCT USES, not a second gate. A harness with
 * its own idea of "authorized" would be a way around the product's.
 */
export function liveAllowed(env = process.env, models = CANDIDATE_MODELS) {
  // EVERY PROVIDER IN THE RUN IS CHECKED, not just Anthropic (§12.94). A
  // model whose provider is not authorized stops the run before any call,
  // with that provider named.
  for (const model of models) {
    if (model.provider === 'anthropic') continue
    const readiness = readinessFor(model.id, env)
    if (!readiness.ready) {
      return {
        allowed: false,
        message:
          [
            `REFUSED. ${model.name} cannot be called.`,
            '',
            readiness.message,
            '',
            'Addendum §12.94: no paid call to any new provider until Daaliyah authorizes it,',
            'after the accounts are configured. No key is read and no call is made until then.',
          ].join('\n'),
      }
    }
  }
  if (models.every((m) => m.provider !== 'anthropic')) return { allowed: true }
  if (!realCallsAuthorized(env)) {
    return {
      allowed: false,
      message:
        `REFUSED. Real API calls are not authorized.\n\n` +
        `Addendum §12.89 lists real API calls and the model comparison among the\n` +
        `things that still need Daaliyah's explicit authorization. When she gives\n` +
        `it, ${LIVE_AUTHORIZED_ENV}=yes records it and this run becomes possible.\n\n` +
        `No key is read and no call is made until then.`,
    }
  }
  if (!apiKeyPresent(env)) {
    return {
      allowed: false,
      message:
        `REFUSED. No ${API_KEY_ENV} is set.\n\n` +
        `Daali checks only whether it is present. Put it in the project's .env\n` +
        `as ${API_KEY_ENV}=... - nothing reads, prints or logs its value.`,
    }
  }
  return { allowed: true }
}

/**
 * The shared daily ledger, when there is a database to reach.
 *
 * OPTIONAL BY NECESSITY, LOUD WHEN ABSENT. The harness can be run against a
 * folder of flyers with no app database at all, and refusing to run at all
 * would be unhelpful; running silently without the shared ceiling would be
 * worse. So it says which of the two it is doing.
 */
export async function openLedger(env = process.env) {
  if (!env.DATABASE_URL) {
    return {
      shared: false,
      note:
        'NOT sharing the app\'s daily ledger: no DATABASE_URL. The budget below is\n' +
        '  this run\'s only limit, and an organizer\'s uploads today are counted\n' +
        '  separately. Set DATABASE_URL to put both on one number.',
    }
  }
  const [{ PrismaClient }, quota, { INSTALLATION_SUBJECT }] = await Promise.all([
    import('@prisma/client'),
    import('@/db/flyerReadQuota'),
    import('@/commands/events/beginFlyerRead'),
  ])
  const prisma = new PrismaClient()
  const hash = quota.hashSubject('INSTALLATION', INSTALLATION_SUBJECT)
  return {
    shared: true,
    note: 'Sharing the app\'s daily ledger: this run and the app draw on one $5.',
    spentToday: (now) => prisma.$transaction((tx) => quota.spentTodayMicros(tx, hash, now)),
    add: (micros, now) =>
      prisma.$transaction((tx) => quota.addSpendMicros(tx, hash, micros, now)),
    close: () => prisma.$disconnect(),
  }
}

/** Every field the scorer compares, as the strings it compares them as. */
export function scoredFields(extraction) {
  const list = (values) => (values && values.length ? values.join(', ') : undefined)
  const times = (extraction.times ?? []).map((t) => (t.label ? `${t.label} ${t.text}` : t.text))
  if (extraction.endTime) times.push(extraction.endTime.text)
  return {
    title: extraction.title,
    time: list(times),
    venueName: extraction.venueName,
    venueAddress: extraction.venueAddress,
    tickets: list(extraction.tickets),
    sections: list(extraction.sections),
    additionalInfo: list(extraction.additionalInfo),
  }
}

/** Every date the model read, as the sheet writes them. */
export function datesAsText(dates) {
  if (!dates || dates.length === 0) return undefined
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December']
  return dates
    .map((d) => {
      const head = d.weekday ? `${d.weekday}, ` : ''
      const tail = d.year === undefined ? '' : `, ${d.year}`
      return `${head}${MONTHS[d.month - 1]} ${d.day}${tail}`
    })
    .join(' ; ')
}

/**
 * One reading, scored on both layers.
 *
 * THE POPULATION LAYER RUNS DAALI'S RULE over the model's extraction, which is
 * what makes "the field stays empty" measurable as correct rather than as a
 * miss (§12.75 item 7, §12.75 item 8, §12.81).
 */
export function toScoredReading(extraction, latencyMs, cost, extra = {}) {
  const planned = planEditorValues(extraction)
  return {
    fields: scoredFields(extraction),
    date: { extraction: datesAsText(extraction.dates), populated: planned.values.startsAt ?? null },
    latencyMs,
    costMicros: cost,
    // §12.99 asks for "the raw reading exactly as returned" beside the scored
    // one. The scored form drops everything the scorer does not compare - a
    // review that could only see the scorer's view could not tell a bad
    // reading from a bad comparison.
    raw: extraction,
    ...extra,
  }
}

/**
 * Read every flyer in the sheet with one model.
 *
 * RESERVED BEFORE EACH CALL AND RECONCILED AFTER, exactly as the product does
 * it (§12.89 item b): the reservation is written to the shared ledger before
 * the request leaves, and corrected to the real token cost when it returns. A
 * run that crashed mid-flight has therefore over-counted, never under-counted.
 *
 * IT STOPS THE MOMENT A LIMIT WOULD BE CROSSED, and says which flyers it did
 * not reach. A partial comparison that announces itself is useful; one that
 * quietly covered 19 of 28 is not.
 */
/**
 * WHEN A CANDIDATE IS ABANDONED - §12.100 item A1.
 *
 * THIS IS A TIME LIMIT, NOT A MONEY ONE, because money was never the exposure.
 * A call that fails releases its whole reservation and costs nothing (see the
 * reconcile below), so a provider returning 503 all afternoon spends $0. What
 * it spends is the run: on 6 December Gemini 4 Carbon took 200, 452 and 219
 * SECONDS on single readings before anything stopped it, and a run that hangs
 * is a run nobody is watching when the budget question finally matters.
 *
 * So two independent stops, and the first to trip wins:
 *
 *   CONSECUTIVE   three flyers in a row that fail every attempt. A provider
 *                 under load fails in runs, not at random, and three in a row
 *                 is the point where the next twenty-five are not worth
 *                 waiting for.
 *   WALL CLOCK    twenty minutes on one candidate. Comfortable for the
 *                 slowest candidate measured - Hydrogen's 28 readings at a
 *                 22-second mean came to about ten minutes - and short enough
 *                 that a stalled candidate cannot hold up the ones behind it.
 *
 * EACH ATTEMPT IS ALREADY BOUNDED at 90 seconds with two retries
 * (REQUEST_TIMEOUT_MS, MAX_RETRIES in providerReaders.ts), so one flyer cannot
 * exceed about four and a half minutes and the consecutive stop cannot exceed
 * about fourteen.
 *
 * STOPPING ONE CANDIDATE STOPS ONLY THAT CANDIDATE. The flyers not reached are
 * returned as `skipped` and the run moves to the next model, which is what
 * §12.99 directed when Carbon could not complete and what §12.100 asks to have
 * in place before it is tried again.
 */
export const CONSECUTIVE_FAILURE_LIMIT = 3
export const CANDIDATE_WALL_CLOCK_MS = 20 * 60_000

/**
 * @param {{
 *   model: any,
 *   files: string[],
 *   dir: string,
 *   budgetMicros: number,
 *   ledger: any,
 *   spentMicros: number,
 *   log: (line: string) => void,
 *   consecutiveFailureLimit?: number,
 *   wallClockMs?: number,
 *   reader?: { read: (bytes: any, format: any) => Promise<any> } | null,
 *   loadFlyer?: ((dir: string, file: string) => Promise<any>) | null,
 * }} options
 */
export async function runModel({
  model,
  files,
  dir,
  budgetMicros,
  ledger,
  spentMicros,
  log,
  consecutiveFailureLimit = CONSECUTIVE_FAILURE_LIMIT,
  wallClockMs = CANDIDATE_WALL_CLOCK_MS,
  // THE TWO SEAMS EXIST FOR THE STOP RULES' TESTS AND FOR NOTHING ELSE.
  // Both default to the real thing, so a run behaves identically whether or
  // not they are passed. A stop rule that is only exercised when a provider
  // is genuinely failing is a stop rule nobody has ever seen work, and the
  // 6 December run is what that costs.
  reader: injectedReader = null,
  loadFlyer = null,
}) {
  // THE HARNESS SELECTS THE REAL READER FOR ITS OWN USE, explicitly. The
  // product's `DAALI_FLYER_READER` setting says which reader an organizer's
  // upload gets; it is not a second authorization, and the comparison would be
  // impossible to run before the model is chosen if it were.
  //
  // EVERY PROVIDER GOES THROUGH ITS OWN GATE. Anthropic keeps its SDK adapter;
  // the others are built by `readerForModel`, each of which refuses unless
  // Daaliyah has authorized that provider (§12.94).
  const reader =
    injectedReader ??
    (model.provider === 'anthropic'
      ? new ClaudeFlyerReader({
          env: { ...process.env, DAALI_FLYER_READER: 'claude', DAALI_FLYER_MODEL: model.id },
        })
      : readerForModel(model.id))

  /** Read the file, check it, and downsample it - the product's own pipeline. */
  const openFlyer =
    loadFlyer ??
    (async (folder, name) => {
      const bytes = new Uint8Array(await readFile(join(folder, name)))
      const check = checkFlyerFile(bytes)
      if (!check.ok) return { rejected: check.rejection.kind }
      return downsampleForReader(bytes, check.format)
    })
  const readings = new Map()
  const reserve = reservationMicros(model)
  const skipped = []
  const failures = []
  let lastError = null
  let spent = spentMicros
  let consecutiveFailures = 0
  let stoppedEarly = null
  const candidateStarted = performance.now()

  for (const file of files) {
    if (spent + reserve > budgetMicros) {
      skipped.push(file)
      continue
    }
    if (stoppedEarly) {
      skipped.push(file)
      continue
    }
    const elapsed = performance.now() - candidateStarted
    if (elapsed > wallClockMs) {
      stoppedEarly = {
        reason: 'wall clock',
        detail: `${Math.round(elapsed / 1000)}s on this candidate, limit ${Math.round(wallClockMs / 1000)}s`,
      }
      log(`  STOPPED - ${stoppedEarly.detail}. The remaining flyers are skipped.`)
      skipped.push(file)
      continue
    }

    const forReader = await openFlyer(dir, file)
    if (forReader.rejected) {
      log(`  ${file.padEnd(28)} SKIPPED - ${forReader.rejected}`)
      continue
    }

    const now = new Date()
    if (ledger.shared) await ledger.add(reserve, now)
    spent += reserve

    let reading = null
    let latencyMs = null
    const started = performance.now()
    try {
      reading = await reader.read(forReader.bytes, forReader.format)
      latencyMs = Math.round(performance.now() - started)
    } catch (err) {
      latencyMs = Math.round(performance.now() - started)
      lastError = err.message
      log(`  ${file.padEnd(28)} FAILED - ${err.message}`)
    }

    // RECONCILE, in whichever direction. A reading that could not be made at
    // all costs nothing and releases the whole reservation.
    const actual = reading?.usage ? costMicros(reading.usage, model) : 0
    const correction = actual - reserve
    if (ledger.shared && correction !== 0) await ledger.add(correction, now)
    spent += correction

    if (reading) {
      consecutiveFailures = 0
      readings.set(
        file,
        toScoredReading(reading.extraction, latencyMs, actual, {
          usage: reading.usage ?? null,
          retries: reading.retries ?? 0,
          // For a hybrid, both passes and the transcript (§12.99).
          transcript: reading.transcript ?? null,
          passes: reading.passes ?? null,
        }),
      )
      log(`  ${file.padEnd(28)} ${String(latencyMs).padStart(6)}ms  ${dollars(actual)}`)
    } else {
      // A failure is recorded too, so "failures and retries" is countable.
      failures.push({ file, latencyMs, error: lastError })
      consecutiveFailures += 1
      if (consecutiveFailures >= consecutiveFailureLimit) {
        stoppedEarly = {
          reason: 'consecutive failures',
          detail: `${consecutiveFailures} flyers in a row failed every attempt; last error: ${lastError}`,
        }
        log(`  STOPPED - ${stoppedEarly.detail}`)
        log('  The remaining flyers are skipped and the run moves to the next candidate.')
      }
    }
  }

  return { readings, spent, skipped, failures, stoppedEarly }
}
