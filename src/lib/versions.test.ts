import { describe, expect, test } from 'vitest'
import { nameOf, newest, upgrade, VERSION } from './versions.ts'

describe('versions', () => {
  test('names', () => {
    expect(nameOf(1)).toBe('qalmos')
    expect(nameOf(2)).toBe('qalmos2')
    expect(VERSION).toBe(2)
  })
  test('1 → 2: the moments into sol3', () => {
    const rows = upgrade(
      {
        agenda: [{ id: 'a', archived: null, shredded: null, creation: '2027-01-01T12:00:00.000Z' }],
        folder: [{ id: 'f', creation: '2027-01-02T00:00:00.000Z' }],
        reminder: [{ id: 'r' }]
      },
      1
    )
    expect(rows.agenda).toEqual([{ id: 'a', archivedSol3: null, shreddedSol3: null, creationSol3: 2027001_000000000 }])
    expect(rows.folder).toEqual([{ id: 'f', creationSol3: 2027001_500000000 }])
    expect(rows.reminder).toEqual([{ id: 'r' }])
  })
  test('a row in sol3 already keeps its moments', () => {
    const row = { id: 'a', archivedSol3: 5, shreddedSol3: null, creationSol3: 7, creation: '2027-01-01T12:00:00.000Z' }
    expect(upgrade({ agenda: [row], folder: [], reminder: [] }, 1).agenda[0].creationSol3).toBe(7)
  })
  test('the newest stays as it is', () => {
    const rows = { agenda: [{ id: 'a' }], folder: [], reminder: [] }
    expect(upgrade(rows, VERSION)).toBe(rows)
  })
  test('merged: only rows not there, or edited later than there', () => {
    const rows = {
      agenda: [
        { id: 'new', updatedAt: '2027-01-01T10:00:00.000Z' },
        { id: 'older', updatedAt: '2027-01-01T10:00:00.000Z' },
        { id: 'newer', updatedAt: '2027-01-01T12:00:00.000Z' },
        { id: 'never changed, made later', updatedAt: null, createdAt: '2027-01-01T12:00:00.000Z' }
      ],
      folder: [],
      reminder: []
    }
    const here = new Map([
      ['older', '2027-01-01T11:00:00.000Z'],
      ['newer', '2027-01-01T11:00:00.000Z'],
      ['never changed, made later', '2027-01-01T11:00:00.000Z']
    ])
    expect(newest(rows, here).agenda.map((row) => row.id)).toEqual(['new', 'newer', 'never changed, made later'])
  })
})
