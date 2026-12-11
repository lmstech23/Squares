import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

// NEGATIVE TESTS FOR THE ARCHITECTURE GUARD (§12.169 acceptance requirement 1).
//
// The real script, scripts/check-event-isolation.sh, is run unchanged against
// small throwaway projects. Each project holds the same set of LEGITIMATE files
// (reads, command-layer writes, a named db helper, an SDK call shaped like a
// write, a test file that seeds rows) plus, for the negative cases, ONE
// unauthorized write. The guard must:
//   - pass the legitimate project, and
//   - fail each negative project, naming the file it caught.
// No database, no network. Needs bash and perl (Git for Windows, or Linux CI).

const REPO = process.cwd()
const SCRIPT = path.join(REPO, 'scripts', 'check-event-isolation.sh')

// A schema with the models the fixtures touch. The guard reads model names
// from it, exactly as it reads the real prisma/schema.prisma.
const SCHEMA = `
model DaaliEvent {
  id String @id
}
model DaaliPageLookChoice {
  draftId String @id
}
model DaaliEventTicketType {
  id String @id
}
model DaaliVanityPath {
  id String @id
}
`

/** Legitimate code the guard must keep allowing. */
const ALLOWED: Record<string, string> = {
  // Reads, through the client and through raw SQL - including a row lock.
  'src/db/reads.ts': `
    export async function reads(prisma: any, tx: any, id: string) {
      await prisma.daaliEvent.findMany({ where: { id } })
      await prisma.daaliEvent.findUnique({ where: { id } })
      await prisma.daaliEvent.count()
      await prisma.$queryRaw<{ id: string }[]>\`
        SELECT "id", "status"
          FROM daali_events
         WHERE "id" = \${id}\`
      await tx.$queryRaw\`SELECT "id" FROM daali_events WHERE "id" = \${id} FOR UPDATE\`
      await prisma.$queryRawUnsafe('SELECT 1 FROM daali_events WHERE "updatedAt" > now()')
    }`,
  // Writes inside the command layer.
  'src/commands/events/doThing.ts': `
    export async function execute(tx: any) {
      await tx.daaliEvent.update({ where: { id: 'x' }, data: {} })
      await tx.daaliPageLookChoice.upsert({ where: { draftId: 'x' }, create: {}, update: {} })
      await tx.$executeRaw\`UPDATE daali_events SET "title" = 'x'\`
      await tx.$queryRaw\`INSERT INTO daali_events ("id") VALUES ('x') RETURNING "id"\`
    }`,
  // A named db helper on the allowed list: its one statement is the guarantee.
  'src/db/capacity.ts': `
    export async function lock(tx: any, id: string) {
      await tx.$executeRaw\`UPDATE daali_events SET "capacity" = "capacity" WHERE "id" = \${id}\`
    }`,
  // An SDK call with the shape client.thing.create( that is not a database write.
  'src/lib/flyer/reader.ts': `
    export class Reader {
      client: any
      async read() { return this.client.messages.create({ model: 'x' }) }
    }`,
  // Test files seed and clear their own fixtures; rule (c) does not apply.
  'src/db/fixtures.test.ts': `
    export async function seed(db: any) {
      await db.daaliEvent.create({ data: {} })
      await db.$executeRaw\`DELETE FROM daali_events\`
    }`,
}

/** One unauthorized write per case, and the file the guard must name. */
const NEGATIVE: { name: string; file: string; code: string }[] = [
  {
    name: 'a direct Prisma write in a db file that is not a named helper',
    file: 'src/db/eventThing.ts',
    code: `export const w = (prisma: any) => prisma.daaliEvent.update({ where: { id: 'x' }, data: {} })`,
  },
  {
    name: 'a direct Prisma write in a route (no command)',
    file: 'src/app/api/events/drafts/[draftId]/page-look/route.ts',
    code: `export async function PUT(db: any) { await db.daaliPageLookChoice.upsert({ where: { draftId: 'x' }, create: {}, update: {} }) }`,
  },
  {
    name: 'a write with an ...AndReturn operation, under any variable name',
    file: 'src/db/types.ts',
    code: `export const w = (client: any) => client.daaliEventTicketType.createManyAndReturn({ data: [] })`,
  },
  {
    name: 'a Prisma write in a newly scanned Events folder (guest RSVP routes)',
    file: 'src/app/api/rsvp/[token]/route.ts',
    code: `export async function POST(prisma: any) { await prisma.daaliEvent.delete({ where: { id: 'x' } }) }`,
  },
  {
    name: 'a raw execute ($executeRaw) outside the command layer',
    file: 'src/lib/events/touch.ts',
    code: 'export const t = (tx: any) => tx.$executeRaw`UPDATE daali_events SET "updatedAt" = now()`',
  },
  {
    name: 'a raw UPDATE through $queryRaw, spread over several lines',
    file: 'src/db/rawUpdate.ts',
    code: 'export const u = (tx: any, id: string) => tx.$queryRaw<{ id: string }[]>`\n  UPDATE daali_vanity_paths p\n     SET "firstResolvedAt" = now()\n   WHERE p."id" = ${id}\n  RETURNING "id"`',
  },
  {
    name: 'a raw INSERT ... ON CONFLICT through $queryRaw',
    file: 'src/db/rawInsert.ts',
    code: 'export const i = (tx: any) => tx.$queryRaw`INSERT INTO daali_events ("id") VALUES (\'x\') ON CONFLICT ("id") DO UPDATE SET "id" = EXCLUDED."id"`',
  },
  {
    name: 'a raw DELETE through $queryRawUnsafe with a literal',
    file: 'src/db/rawDelete.ts',
    code: `export const d = (prisma: any) => prisma.$queryRawUnsafe('DELETE FROM daali_events WHERE "id" = $1', 'x')`,
  },
  {
    name: 'raw SQL the guard cannot read ($queryRawUnsafe with a variable)',
    file: 'src/db/rawUnsafe.ts',
    code: `export const q = (prisma: any, sql: string) => prisma.$queryRawUnsafe(sql)`,
  },
]

const roots: string[] = []

function project(extra?: { file: string; code: string }): string {
  const root = mkdtempSync(path.join(tmpdir(), 'daali-guard-'))
  roots.push(root)
  mkdirSync(path.join(root, 'scripts'), { recursive: true })
  cpSync(SCRIPT, path.join(root, 'scripts', 'check-event-isolation.sh'))
  mkdirSync(path.join(root, 'prisma'), { recursive: true })
  writeFileSync(path.join(root, 'prisma', 'schema.prisma'), SCHEMA)
  const files = { ...ALLOWED, ...(extra ? { [extra.file]: extra.code } : {}) }
  for (const [rel, code] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true })
    writeFileSync(path.join(root, rel), code)
  }
  return root
}

function guard(root: string): { status: number | null; out: string } {
  const r = spawnSync('bash', [path.join(root, 'scripts', 'check-event-isolation.sh')], { encoding: 'utf8' })
  return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}

describe('the architecture guard (§12.169): negative tests', () => {
  before(() => {
    const r = spawnSync('bash', ['-c', 'command -v perl'], { encoding: 'utf8' })
    assert.equal(r.status, 0, 'bash and perl are needed to run the guard')
  })
  after(() => {
    for (const root of roots) rmSync(root, { recursive: true, force: true })
  })

  it('PASSES legitimate code: reads, raw SELECTs and row locks, command-layer writes, a named helper, an SDK call, test fixtures', () => {
    const { status, out } = guard(project())
    assert.equal(status, 0, out)
    assert.match(out, /Event path isolation OK/)
  })

  for (const c of NEGATIVE) {
    it(`FAILS on ${c.name}`, () => {
      const { status, out } = guard(project(c))
      assert.equal(status, 1, out)
      assert.match(out, /VIOLATION \[WRITE\]/)
      assert.ok(out.includes(c.file), `names ${c.file}:\n${out}`)
      // Only the planted file is reported: the legitimate files stay allowed.
      for (const allowed of Object.keys(ALLOWED)) assert.ok(!out.includes(`in ${allowed}`), `${allowed} wrongly reported:\n${out}`)
    })
  }
})
