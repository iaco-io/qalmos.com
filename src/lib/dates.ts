// days and weeks, as the app counts them (local time: a day runs from midnight to midnight)

export const FIRST_DAY = 6 // the week starts on saturday
export const CARE_DAYS = new Set([6, 0]) // saturday, sunday

export const locale = navigator.language

export const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
export const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
export const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

// whole days from one date's day to another's (rounded, so a daylight-saving hour doesn't count)
export const daysBetween = (from: Date, to: Date) =>
  Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86_400_000)

// 1 … 366
export const dayOfYear = (date: Date) => daysBetween(new Date(date.getFullYear(), 0, 1), date) + 1

// a day as YYYYDDD (year, then day of the year), and back
export const ordinal = (date: Date) => date.getFullYear() * 1000 + dayOfYear(date)
export const fromOrdinal = (oday: number) => new Date(Math.floor(oday / 1000), 0, oday % 1000)

// how far into its day a moment is, from 0 to 1
export const dayFraction = (date: Date) => (date.getTime() - startOfDay(date).getTime()) / 86_400_000

// sol3: the earth's own time zone, UTC−12, for moments (when something happened), the same wherever it's seen.
// a moment as YYYYDDDTTTTTTTTT in sol3 (9 Ts: the day's billionths, steps of 86.4 µs: as much as a whole number
// holds exactly, Number.MAX_SAFE_INTEGER, till the year 9007)
const SOL3 = -12 * 3_600_000 // ms from UTC
const STEPS = 1_000_000_000 // a day's
export function sol3(when: Date | number) {
  const at = (typeof when === 'number' ? when : when.getTime()) + SOL3 // its sol3 clock, read as if UTC
  const year = new Date(at).getUTCFullYear()
  const into = at - Date.UTC(year, 0, 1)
  const day = Math.floor(into / 86_400_000) + 1
  const fraction = Math.min(Math.floor(((into % 86_400_000) / 86_400_000) * STEPS), STEPS - 1)
  return (year * 1000 + day) * STEPS + fraction
}

// a moment kept as YYYYDDDTTTTT in local time (before sol3), as a date
export const fromLocalMoment = (moment: number) =>
  new Date(fromOrdinal(Math.floor(moment / 100_000)).getTime() + ((moment % 100_000) / 100_000) * 86_400_000)

// how many days a date is from the start of its week
export const weekIndex = (date: Date) => (date.getDay() - FIRST_DAY + 7) % 7

const narrow = new Intl.DateTimeFormat(locale, { weekday: 'narrow' })
const short = new Intl.DateTimeFormat(locale, { weekday: 'short' })

// 4 jan 2026 is a sunday, so 4 + day gives a date on that weekday
export const weekdayLetter = (day: number) => narrow.format(new Date(2026, 0, 4 + day)).toLowerCase()

// short weekday name, at most 3 letters and without dots: "thu", "jeu", "qui", "do", "tor"
export const weekdayShort = (day: number) =>
  short
    .format(new Date(2026, 0, 4 + day))
    .replace('.', '')
    .slice(0, 3)
    .toLowerCase()

// numbers with leading zeros, and a time of day: 7 → "07", 125 minutes → "02:05", a day → "2026-12-16"
export const pad = (value: number, digits = 2) => String(value).padStart(digits, '0')
export const hhmm = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
export const isoDay = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

// a day, short: "dec-21"; with its year in front ("2026-dec-21") when asked
const month = new Intl.DateTimeFormat(locale, { month: 'short' })
export const monthDay = (date: Date, year = false) =>
  `${year ? `${date.getFullYear()}-` : ''}${month.format(date).replace('.', '').toLowerCase()}-${pad(date.getDate())}`
