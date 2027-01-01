// the database's versions: each has a number, in the name of its database (1: qalmos, 2: qalmos2, …), and a step
// to the next one, a plain function from its rows to the next version's. data from any version (a database left on
// a device, or a backup) goes through the steps to the newest. a new version is needed only for what Evolu can't
// change in place (a column gone, renamed or of another format); a new column needs none
import { fromLocalMoment, sol3 } from './dates.ts'

export const VERSION = 2 // the newest
export const nameOf = (version: number) => (version === 1 ? 'qalmos' : `qalmos${version}`)

export type Row = Record<string, unknown>
export type Rows = { agenda: Row[]; folder: Row[]; reminder: Row[] }

const fromLocal = (moment: unknown) => (typeof moment === 'number' ? sol3(fromLocalMoment(moment)) : null)
const fromIso = (iso: unknown) => (typeof iso === 'string' ? sol3(new Date(iso)) : null)

const STEPS: Record<number, (rows: Rows) => Rows> = {
  // 1 → 2: the moments into sol3 (UTC−12, YYYYDDDTTTTTTTTT): archived and shredded from local YYYYDDDTTTTT,
  // creation from an ISO date (a row that has them in sol3 already keeps those)
  1: ({ agenda, folder, reminder }) => ({
    agenda: agenda.map(({ archived, shredded, creation, ...row }) => ({
      ...row,
      archivedSol3: row.archivedSol3 ?? fromLocal(archived),
      shreddedSol3: row.shreddedSol3 ?? fromLocal(shredded),
      creationSol3: row.creationSol3 ?? fromIso(creation)
    })),
    folder: folder.map(({ creation, ...row }) => ({ ...row, creationSol3: row.creationSol3 ?? fromIso(creation) })),
    reminder
  })
}

// rows of a version, brought to the newest
export function upgrade(rows: Rows, from: number) {
  for (let version = from; version < VERSION; version++) rows = STEPS[version](rows)
  return rows
}

// what of the old rows goes into the newest database, merged with what's there (it may have come from another
// device that moved first): a row not there yet, or edited later than the one there. so a
// device slow to move can't bring back old values over newer edits
export const changed = (row: Row) => String(row.updatedAt ?? row.createdAt ?? '') // (updatedAt: empty till a first change)
export function newest(rows: Rows, here: Map<unknown, string>): Rows {
  const later = (row: Row) => {
    const there = here.get(row.id)
    return there === undefined || changed(row) > there
  }
  return { agenda: rows.agenda.filter(later), folder: rows.folder.filter(later), reminder: rows.reminder.filter(later) }
}
