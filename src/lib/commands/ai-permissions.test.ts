import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { AI_PERMISSIONS, refuseUnlessAiAllowed } from './authorize.ts'
import type { ActorContext } from './types.ts'

// AI PERMISSION, STATICALLY (§12.176 decision 1, §12.177).
//
// DEFAULT DENY only works if every command is in the table and every command
// asks the table FIRST. These tests read the source of src/commands and fail
// when:
//   - a command (a `name:` passed to runCommand) has no classification;
//   - the table names a command that does not exist;
//   - an exported command's first statement is not the AI check, or checks a
//     name other than the one it runs under.
// No database. Runs in `npm test`.

const ROOT = join(process.cwd(), 'src', 'commands')

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full))
    else if (entry.endsWith('.ts') && !entry.endsWith('.test.ts')) out.push(full)
  }
  return out
}

type Found = { file: string; command: string; runName: string | null; checkName: string | null; firstLine: string }

/** Every exported command in src/commands, with the name it runs under and the name it checks. */
function commandsInSource(): Found[] {
  const found: Found[] = []
  for (const file of sourceFiles(ROOT)) {
    const src = readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
    const decl = /^export const (\w+): Command<[\s\S]*?=\s*(?:async\s*)?\(input, ctx\) =>\s*\{\n/gm
    const starts: { command: string; bodyAt: number; declAt: number }[] = []
    for (let m = decl.exec(src); m; m = decl.exec(src)) {
      starts.push({ command: m[1], bodyAt: m.index + m[0].length, declAt: m.index })
    }
    // A command written without a block body can't have a first statement.
    const bare = /^export const (\w+): Command<[\s\S]*?=\s*(?:async\s*)?\(input, ctx\) =>\s*\n\s*runCommand/gm
    for (let m = bare.exec(src); m; m = bare.exec(src)) {
      found.push({ file: relative(process.cwd(), file), command: m[1], runName: null, checkName: null, firstLine: '(no block body)' })
    }
    starts.forEach((s, i) => {
      const end = i + 1 < starts.length ? starts[i + 1].declAt : src.length
      const body = src.slice(s.bodyAt, end)
      const firstLine = body.split('\n').find((l) => l.trim() !== '') ?? ''
      const check = /^\s*const refused = refuseUnlessAiAllowed<[^>]+>\('([^']+)', ctx\.actor\)$/.exec(firstLine)
      const second = body.split('\n').filter((l) => l.trim() !== '')[1] ?? ''
      const run = /runCommand\(\{\s*name: '([^']+)'/.exec(body)
      found.push({
        file: relative(process.cwd(), file),
        command: s.command,
        runName: run ? run[1] : null,
        checkName: check && /^\s*if \(refused\) return refused$/.test(second) ? check[1] : null,
        firstLine: firstLine.trim(),
      })
    })
  }
  return found
}

/** Every name passed to runCommand anywhere in src/commands. */
function runCommandNames(): string[] {
  const names: string[] = []
  for (const file of sourceFiles(ROOT)) {
    const src = readFileSync(file, 'utf8')
    for (const m of src.matchAll(/runCommand\(\{\s*name: '([^']+)'/g)) names.push(m[1])
  }
  return names.sort()
}

describe('AI permission classification (static, default deny)', () => {
  const commands = commandsInSource()

  test('there are 29 Daali Events commands and every one is found (22, plus R1\'s two, plus scheduling\'s one, plus R2\'s one, plus the published schedule\'s three)', () => {
    assert.equal(runCommandNames().length, 29)
    assert.equal(commands.length, 29, commands.map((c) => c.command).join(', '))
  })

  test('every command has a classification, and every classification names a command', () => {
    const names = runCommandNames()
    const unclassified = names.filter((n) => !(n in AI_PERMISSIONS))
    assert.deepEqual(unclassified, [], `commands with no AI classification: ${unclassified.join(', ')}`)
    const stale = Object.keys(AI_PERMISSIONS).filter((k) => !names.includes(k))
    assert.deepEqual(stale, [], `classifications for commands that do not exist: ${stale.join(', ')}`)
  })

  test('every command checks AI permission as its FIRST statement, under its own name', () => {
    for (const c of commands) {
      assert.ok(c.checkName, `${c.file} ${c.command}: first statement is not the AI check: "${c.firstLine}"`)
      assert.equal(c.checkName, c.runName, `${c.file} ${c.command}: checks '${c.checkName}' but runs as '${c.runName}'`)
    }
  })

  test('the approved split: 5 allowed with approval, 24 never (R1 added two, scheduling one, R2 one and the published schedule three, all never)', () => {
    const allowed = Object.entries(AI_PERMISSIONS).filter(([, v]) => v.permission === 'ALLOWED_WITH_APPROVAL').map(([k]) => k).sort()
    assert.deepEqual(allowed, ['addSlot', 'createEvent', 'removeSlot', 'setSheetOpen', 'updateEvent'])
    const never = Object.entries(AI_PERMISSIONS).filter(([, v]) => v.permission === 'NEVER').map(([k]) => k).sort()
    assert.deepEqual(never, [
      'cancelClaim', 'cancelEvent', 'cancelRegistration', 'changeRegistrationPartySize', 'claimDraft', 'claimSlot',
      'closeEvent', 'createDraft', 'deleteDraft', 'events.addSeriesDates', 'events.attachFlyer', 'events.beginFlyerRead',
      'events.confirmFlyerReplacement', 'events.publishSeries', 'events.replaceLiveFlyer', 'events.restoreSeriesDate', 'events.setPageLook', 'events.setRepeat', 'events.setSchedule',
      'events.setSeriesPageStyle', 'publishEvent', 'registerForEvent',
      'replaceEventSections', 'updateDraft',
    ])
  })

  test('every classification quotes a source; the eight uncovered commands carry the §12.177 source exactly', () => {
    for (const [name, v] of Object.entries(AI_PERMISSIONS)) {
      assert.ok(v.source.length > 20, `${name} has no quoted source`)
    }
    for (const name of [
      'createDraft', 'updateDraft', 'claimDraft', 'events.setPageLook', 'replaceEventSections',
      'events.beginFlyerRead', 'events.attachFlyer', 'events.confirmFlyerReplacement',
    ]) {
      assert.equal(AI_PERMISSIONS[name].source, 'Daaliyah, §12.177: not covered by the approved documents; denied by default')
    }
  })

  test('R1: events.setRepeat is never, by her decision; events.publishSeries is never, as publishing is', () => {
    assert.deepEqual(AI_PERMISSIONS['events.setRepeat'], { permission: 'NEVER', source: 'Daaliyah, §12.187: "events.setRepeat is NEVER for AI."' })
    assert.equal(AI_PERMISSIONS['events.publishSeries'].permission, 'NEVER')
    assert.match(AI_PERMISSIONS['events.publishSeries'].source, /Publish, close or cancel anything \| Never \| Organizer action only/)
  })

  test('scheduling G7: events.setSchedule is never, as the same choice as events.setRepeat', () => {
    assert.equal(AI_PERMISSIONS['events.setSchedule'].permission, 'NEVER')
    assert.match(AI_PERMISSIONS['events.setSchedule'].source, /§12\.187/)
  })
})

describe('refuseUnlessAiAllowed', () => {
  const agent: ActorContext = { kind: 'AGENT', onBehalfOfUserId: 'owner-1', planExecutionId: 'plan-1' }
  const human: ActorContext = { kind: 'HUMAN', userId: 'owner-1' }

  test('a human is never refused by it, whatever the command (their checks follow unchanged)', () => {
    for (const name of [...Object.keys(AI_PERMISSIONS), 'someCommandNobodyClassified']) {
      assert.equal(refuseUnlessAiAllowed(name, human), null)
      assert.equal(refuseUnlessAiAllowed(name, { kind: 'HUMAN', eventPersonId: 'p1' }), null)
    }
  })

  test('an AI actor is refused for every NEVER command, even on behalf of the organizer', () => {
    for (const [name, v] of Object.entries(AI_PERMISSIONS)) {
      if (v.permission !== 'NEVER') continue
      const r = refuseUnlessAiAllowed(name, agent)
      assert.ok(r && !r.ok && r.code === 'FORBIDDEN', name)
    }
  })

  test('DEFAULT DENY: an AI actor is refused for a command with no classification', () => {
    const r = refuseUnlessAiAllowed('someCommandNobodyClassified', agent)
    assert.ok(r && !r.ok && r.code === 'FORBIDDEN')
  })

  test('an AI actor passes the AI check only for the five allowed-with-approval commands', () => {
    for (const name of ['createEvent', 'updateEvent', 'addSlot', 'removeSlot', 'setSheetOpen']) {
      assert.equal(refuseUnlessAiAllowed(name, agent), null, name)
    }
  })
})
