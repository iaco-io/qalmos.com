// an entry's numbers and words, without the database: where its start puts it, which list it's in,
// and what a search's text matches (plain functions, tested in entries.test.ts)
import { sqliteTrue } from '@evolu/common'
import type { FolderId, List } from './data.svelte.ts'
import { fromOrdinal, ordinal } from './dates.ts'

// a start is YYYYDDDTTTTPPPP: its day (YYYYDDD), its time (TTTT, the fraction of the day in 1/10000;
// 0000 for the whole day) and its position among entries at that time (PPPP)
export const DAY = 100_000_000 // a whole day's starts

// a new entry's start on a day, at a time (a fraction of the day; 0: the whole day)
export const startAt = (on: Date, time = 0) => (ordinal(on) * 10_000 + Math.round(time * 10_000)) * 10_000

// the same start on another day (or the whole day, for an entry without one)
export const startOn = (on: Date, start: number | null) => ordinal(on) * DAY + ((start ?? 0) % DAY)

// a reminder is DDDTTTT: so many days (DDD) and 1/10000s of a day (TTTT) before the start
export const reminderDays = (remind: number) => Math.floor(remind / 10_000)
export const reminderTime = (remind: number) => remind % 10_000

// reminders go in steps of 15 minutes (each just over 1% of a day, so a whole % tells them apart)
export const STEP = 10_000 / 96 // TTTT: 15 minutes

// a reminder as days, hours and minutes, and back
export function reminderParts(remind: number) {
  const quarters = Math.round(reminderTime(remind) / STEP)
  return { days: reminderDays(remind), hours: Math.floor(quarters / 4), minutes: (quarters % 4) * 15 }
}
export const reminderOf = (days: number, hours: number, minutes: number) =>
  days * 10_000 + Math.round((hours * 4 + minutes / 15) * STEP)

// a reminder, short: "0 min", "15 min", "2 h", "1 d 2 h 30 min"
export function reminderLabel(remind: number) {
  const { days, hours, minutes } = reminderParts(remind)
  const parts = [days && `${days} d`, hours && `${hours} h`, minutes && `${minutes} min`].filter(Boolean)
  return parts.join(' ') || '0 min'
}

// its day, or null without one
export const dayOf = (entry: { start: number | null }) =>
  entry.start === null ? null : fromOrdinal(Math.floor(entry.start / DAY))

// its time as the fraction of the day, or null for the whole day
export function timeOf(entry: { start: number | null }) {
  const tttt = entry.start === null ? 0 : Math.floor(entry.start / 10_000) % 10_000
  return tttt === 0 ? null : tttt / 10_000
}

// the list it's in: the trash, the archive, its folder, or the inbox (none: it's only on a day)
export function listOf(entry: {
  start: number | null
  folder: FolderId | null
  archivedSol3: number | null
  isDeleted: unknown
}): List | null {
  if (entry.isDeleted === sqliteTrue) return 'trash'
  if (entry.archivedSol3 !== null) return 'archive'
  return entry.folder ?? (entry.start === null ? 'inbox' : null)
}

// a search's text, as a pattern for sqlite's like (escaped with "!"): "." is any one character, ".*"
// any number of them, the rest is itself (% and _ too, which like would take as those)
export const pattern = (text: string) => `%${text.replace(/[!%_]/g, '!$&').replace(/\.\*/g, '%').replace(/\./g, '_')}%`
