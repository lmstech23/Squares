import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { diagnosticsDir, prune, recordReading, MAX_RECORDS, RETENTION_DAYS, type DiagnosticRecord } from './diagnostics.ts'

// §12.105 item 2 - development-only extraction diagnostics. No network, no
// database: a temporary folder outside the repository, removed afterwards.

const REPO = path.resolve('.')

test('OFF BY DEFAULT: nothing is written unless switched on', () => {
  assert.equal(diagnosticsDir({ NODE_ENV: 'development' }, REPO), null)
  assert.equal(diagnosticsDir({ NODE_ENV: 'development', DAALI_EXTRACTION_DIAGNOSTICS: 'yes' }, REPO), null, 'only "on"')
})

test('DEVELOPMENT ONLY: on in a production build is still off', () => {
  assert.equal(diagnosticsDir({ NODE_ENV: 'production', DAALI_EXTRACTION_DIAGNOSTICS: 'on' }, REPO), null)
  assert.equal(diagnosticsDir({ DAALI_EXTRACTION_DIAGNOSTICS: 'on' }, REPO), null)
})

test('NEVER INSIDE THE REPOSITORY', () => {
  const on = { NODE_ENV: 'development', DAALI_EXTRACTION_DIAGNOSTICS: 'on' }
  assert.equal(diagnosticsDir({ ...on, DAALI_EXTRACTION_DIAGNOSTICS_DIR: path.join(REPO, 'diag') }, REPO), null)
  assert.equal(diagnosticsDir({ ...on, DAALI_EXTRACTION_DIAGNOSTICS_DIR: REPO }, REPO), null)
  const outside = path.join(tmpdir(), 'daali-diag-elsewhere')
  assert.equal(diagnosticsDir({ ...on, DAALI_EXTRACTION_DIAGNOSTICS_DIR: outside }, REPO), path.resolve(outside))
})

function sample(): DiagnosticRecord {
  return {
    recordedAt: '2026-12-07T00:00:00.000Z',
    draftId: 'cmtestdraft',
    flyerId: 'f1',
    model: { reader: 'real', provider: 'openai', id: 'gpt-6.2-astra' },
    outcome: 'applied',
    rawExtraction: { title: 'X' },
    parsedExtraction: { title: 'X' },
    normalized: { values: { title: 'X' } },
    persisted: { title: 'X' },
    timing: { aiProcessingMs: 5000, totalUploadMs: 7000 },
    cost: { reservedMicros: 156000, actualMicros: 27360, actualUsd: '0.027360', usage: null },
  }
}

test('a record is written with exactly the allowlisted keys', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'daali-diag-'))
  try {
    const env = { NODE_ENV: 'development', DAALI_EXTRACTION_DIAGNOSTICS: 'on', DAALI_EXTRACTION_DIAGNOSTICS_DIR: dir }
    const file = await recordReading(sample(), env, REPO)
    assert.ok(file)
    const written = JSON.parse(await readFile(file!, 'utf8'))
    assert.deepEqual(Object.keys(written).sort(), [
      'cost', 'draftId', 'flyerId', 'model', 'normalized', 'outcome', 'parsedExtraction',
      'persisted', 'rawExtraction', 'recordedAt', 'timing',
    ])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test(`RETENTION: older than ${RETENTION_DAYS} days is removed, and at most ${MAX_RECORDS} are kept`, async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'daali-diag-'))
  try {
    const now = new Date('2026-12-20T00:00:00Z')
    const old = path.join(dir, 'old.json')
    await writeFile(old, '{}')
    const longAgo = new Date(now.getTime() - (RETENTION_DAYS + 1) * 86_400_000)
    await utimes(old, longAgo, longAgo)
    for (let i = 0; i < MAX_RECORDS + 5; i++) {
      const f = path.join(dir, `r${String(i).padStart(4, '0')}.json`)
      await writeFile(f, '{}')
      const at = new Date(now.getTime() - (MAX_RECORDS + 5 - i) * 1000)
      await utimes(f, at, at)
    }
    await prune(dir, now)
    const left = await readdir(dir)
    assert.ok(!left.includes('old.json'), 'past retention')
    assert.equal(left.length, MAX_RECORDS - 1, 'room left for the next record')
    assert.ok(!left.includes('r0000.json'), 'the oldest go first')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
