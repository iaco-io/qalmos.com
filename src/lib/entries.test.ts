import { describe, expect, test } from 'vitest'
import { sqliteTrue } from '@evolu/common'
import type { FolderId } from './data.svelte.ts'
import {
  dayOf,
  listOf,
  pattern,
  startAt,
  startOn,
  timeOf,
  reminderLabel,
  reminderOf,
  reminderParts
} from './entries.ts'

const day = new Date(2026, 11, 16)
const folder = 'folder-1' as FolderId

describe('starts', () => {
  test('a whole day: its day, and no time', () => {
    const start = startAt(day)
    expect(start).toBe(2026350_0000_0000)
    expect(dayOf({ start })).toEqual(day)
    expect(timeOf({ start })).toBeNull()
  })

  test('a time: the fraction of its day', () => {
    const start = startAt(day, 0.75)
    expect(start).toBe(2026350_7500_0000)
    expect(timeOf({ start })).toBe(0.75)
  })

  test('no day', () => {
    expect(dayOf({ start: null })).toBeNull()
    expect(timeOf({ start: null })).toBeNull()
  })

  test('moved to another day, it keeps its time and position', () => {
    const start = startAt(day, 0.5) + 7
    expect(startOn(new Date(2027, 0, 1), start)).toBe(2027001_5000_0007)
    expect(startOn(day, null)).toBe(startAt(day)) // without a day: the whole day
  })
})

describe('lists', () => {
  const entry = { start: null, folder: null, archivedSol3: null, isDeleted: null }

  test('the inbox: no day, no folder', () => {
    expect(listOf(entry)).toBe('inbox')
  })

  test('only on a day: no list', () => {
    expect(listOf({ ...entry, start: startAt(day) })).toBeNull()
  })

  test('its folder, with a day or without', () => {
    expect(listOf({ ...entry, folder })).toBe(folder)
    expect(listOf({ ...entry, folder, start: startAt(day) })).toBe(folder)
  })

  test('the archive, then the trash, come first', () => {
    expect(listOf({ ...entry, folder, archivedSol3: 1 })).toBe('archive')
    expect(listOf({ ...entry, folder, archivedSol3: 1, isDeleted: sqliteTrue })).toBe('trash')
  })
})

describe('search patterns', () => {
  test('the text is found anywhere', () => {
    expect(pattern('call')).toBe('%call%')
  })

  test('"." is any one character, ".*" any number', () => {
    expect(pattern('c.ll')).toBe('%c_ll%')
    expect(pattern('call.*bank')).toBe('%call%bank%')
  })

  test("like's own wildcards, and the escape, are themselves", () => {
    expect(pattern('50%')).toBe('%50!%%')
    expect(pattern('a_b')).toBe('%a!_b%')
    expect(pattern('wow!')).toBe('%wow!!%')
  })
})

describe('reminderLabel', () => {
  test('says how long before, shortly', () => {
    expect([0, 104, 208, 417, 833, 10_000].map(reminderLabel)).toEqual([
      '0 min',
      '15 min',
      '30 min',
      '1 h',
      '2 h',
      '1 d'
    ])
  })

  test('days, hours and minutes, and back', () => {
    const remind = reminderOf(1, 2, 45)
    expect(reminderLabel(remind)).toBe('1 d 2 h 45 min')
    expect(reminderParts(remind)).toEqual({ days: 1, hours: 2, minutes: 45 })
    expect(reminderOf(0, 23, 45)).toBeLessThan(10_000)
  })
})
