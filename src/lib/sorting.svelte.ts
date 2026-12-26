// how a list is sorted: in its own order (custom, the one moved by hand), by time, or by title. a folder or
// notebook keeps its own (in the database); the days, and the other lists (the inbox, the trash, the
// archive), one each, kept on this device

import { keep, read } from './stored.ts'

export type Sort = 'custom' | 'time' | 'title'
export type Sorted = 'day' | 'list'

const DEFAULTS: Record<Sorted, Sort> = { day: 'time', list: 'custom' }
const KEY = (what: Sorted) => `sort-${what}`

export const sorts = $state(
  Object.fromEntries(
    (Object.keys(DEFAULTS) as Sorted[]).map((what) => [what, (read(KEY(what)) as Sort | null) ?? DEFAULTS[what]])
  ) as Record<Sorted, Sort>
)

export function sortBy(what: Sorted, sort: Sort) {
  sorts[what] = sort
  keep(KEY(what), sort)
}

// sorted copies: by a number (empty last), or by title
const byNumber = <T>(rows: readonly T[], value: (row: T) => number | null) =>
  rows.toSorted((a, b) => (value(a) ?? Infinity) - (value(b) ?? Infinity))
const byTitle = <T extends { title: string | null }>(rows: readonly T[]) =>
  rows.toSorted((a, b) =>
    (a.title ?? '').localeCompare(b.title ?? '', undefined, { sensitivity: 'base', numeric: true })
  )

type Row = { title: string | null; start: number | null; folderOrder: number | null }

// by time, entries at the same time (or both with none) can still be moved among themselves
export const sameTime = (a: Row, b: Row) =>
  (a.start === null) === (b.start === null) &&
  (a.start === null || Math.floor(a.start / 10_000) === Math.floor((b.start ?? 0) / 10_000))

// a day's entries: their own order is their start's position (PPPP), whatever their time
export function sortDay<T extends Row>(rows: readonly T[], sort: Sort) {
  if (sort === 'title') return byTitle(rows)
  if (sort === 'custom') return byNumber(rows, (row) => (row.start === null ? null : row.start % 10_000))
  return rows // (by time: as they come)
}

// a list's entries, or notes: their own order is their order; by time, by their day and time (none last)
export function sortList<T extends Row>(rows: readonly T[], sort: Sort) {
  if (sort === 'title') return byTitle(rows)
  if (sort === 'time') return byNumber(rows, (row) => row.start)
  return byNumber(rows, (row) => row.folderOrder)
}
