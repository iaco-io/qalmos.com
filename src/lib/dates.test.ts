import { describe, expect, test } from 'vitest'
import {
  addDays,
  dayFraction,
  dayOfYear,
  daysBetween,
  fromLocalMoment,
  fromOrdinal,
  ordinal,
  sameDay,
  sol3,
  startOfDay,
  weekIndex
} from './dates.ts'

describe('days', () => {
  test('the day of the year runs 1 … 365, or 366 in a leap year', () => {
    expect(dayOfYear(new Date(2026, 0, 1))).toBe(1)
    expect(dayOfYear(new Date(2026, 11, 31))).toBe(365)
    expect(dayOfYear(new Date(2028, 11, 31))).toBe(366)
  })

  test('a day as YYYYDDD, and back', () => {
    expect(ordinal(new Date(2026, 11, 16, 15, 30))).toBe(2026350)
    expect(fromOrdinal(2026350)).toEqual(new Date(2026, 11, 16))
    expect(fromOrdinal(ordinal(new Date(2028, 1, 29)))).toEqual(new Date(2028, 1, 29))
  })

  test('adding days crosses months, years and daylight saving', () => {
    expect(addDays(new Date(2026, 11, 31), 1)).toEqual(new Date(2027, 0, 1))
    expect(addDays(new Date(2026, 2, 28), 2)).toEqual(new Date(2026, 2, 30)) // over the spring change in europe
    expect(daysBetween(new Date(2026, 2, 28), new Date(2026, 2, 30))).toBe(2)
    expect(daysBetween(new Date(2026, 9, 24), new Date(2026, 9, 26))).toBe(2) // over the autumn change
  })

  test('the same day, whatever the time', () => {
    expect(sameDay(new Date(2026, 4, 1, 0, 0), new Date(2026, 4, 1, 23, 59))).toBe(true)
    expect(sameDay(new Date(2026, 4, 1), new Date(2026, 4, 2))).toBe(false)
    expect(startOfDay(new Date(2026, 4, 1, 13, 5))).toEqual(new Date(2026, 4, 1))
  })

  test('how far into its day a moment is', () => {
    expect(dayFraction(new Date(2026, 4, 1))).toBe(0)
    expect(dayFraction(new Date(2026, 4, 1, 12))).toBe(0.5)
    expect(dayFraction(new Date(2026, 4, 1, 18))).toBe(0.75)
  })

  test('weeks start on saturday', () => {
    expect(weekIndex(new Date(2026, 11, 12))).toBe(0) // a saturday
    expect(weekIndex(new Date(2026, 11, 13))).toBe(1) // sunday
    expect(weekIndex(new Date(2026, 11, 18))).toBe(6) // friday
  })
})

describe('sol3', () => {
  test('is UTC−12, as YYYYDDDTTTTTTTTT', () => {
    expect(sol3(new Date(Date.UTC(2027, 0, 1, 12)))).toBe(2027001_000000000) // noon UTC: sol3's midnight
    expect(sol3(new Date(Date.UTC(2027, 0, 1, 0)))).toBe(2026365_500000000) // midnight UTC: noon the day before
    expect(sol3(Date.UTC(2027, 0, 2, 0))).toBe(2027001_500000000)
  })
  test('stays a whole number JavaScript holds exactly', () => {
    expect(Number.isSafeInteger(sol3(Date.UTC(2999, 11, 31, 23, 59, 59, 999)))).toBe(true)
  })
  test('reads a local moment from before sol3', () => {
    expect(fromLocalMoment(202636475000).getTime()).toBe(new Date(2026, 11, 30, 18).getTime())
  })
})
