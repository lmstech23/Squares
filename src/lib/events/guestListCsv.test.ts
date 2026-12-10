import { test } from 'node:test'
import assert from 'node:assert/strict'
import { csvFilename, guardFormula, guestListCsv, isoInZone } from './guestListCsv.ts'

test('the approved file, byte for byte (§12.6)', () => {
  const csv = guestListCsv(
    [
      { name: 'Taylor "T" Brooks', email: 't@example.com', partySize: 1, status: 'CANCELLED', createdAt: new Date('2026-12-11T15:00:00Z') },
      { name: 'Jordan Williams', email: 'jordan@example.com', partySize: 2, status: 'CONFIRMED', createdAt: new Date('2026-12-10T14:03:22Z') },
      { name: '=HYPERLINK("x")', email: '@evil', partySize: 3, status: 'CONFIRMED', createdAt: new Date('2026-07-01T12:00:00Z') },
    ],
    'America/New_York',
  )
  assert.equal(
    csv,
    '﻿' +
      'Name,Email,Registration,Quantity,Status,Date registered\r\n' +
      '"\'=HYPERLINK(""x"")",\'@evil,Free RSVP,3,Confirmed,2026-07-01T08:00:00-04:00\r\n' +
      'Jordan Williams,jordan@example.com,Free RSVP,2,Confirmed,2026-12-10T09:03:22-05:00\r\n' +
      '"Taylor ""T"" Brooks",t@example.com,Free RSVP,1,Cancelled,2026-12-11T10:00:00-05:00\r\n',
  )
})

test('the formula guard covers exactly = + - @', () => {
  for (const v of ['=1', '+1', '-1', '@a']) assert.equal(guardFormula(v), `'${v}`)
  for (const v of ['1', 'a=b', ' =1']) assert.equal(guardFormula(v), v)
})

test('offsets follow the zone, including half-hour zones', () => {
  assert.equal(isoInZone(new Date('2026-12-10T14:03:22Z'), 'Asia/Kolkata'), '2026-12-10T19:33:22+05:30')
  assert.equal(isoInZone(new Date('2026-12-10T14:03:22Z'), 'UTC'), '2026-12-10T14:03:22+00:00')
})

test('the filename', () => {
  assert.equal(csvFilename('Ugly-Sweater-Party', new Date('2026-12-11T03:00:00Z'), 'America/New_York'), 'guests-Ugly-Sweater-Party-2026-12-10.csv')
})
