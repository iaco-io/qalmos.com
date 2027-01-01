import { browser } from '$app/env'
import {
  AppName,
  createEvoluApp,
  createQueryBuilder,
  id,
  maxLength,
  NonEmptyTrimmedString100,
  NonEmptyTrimmedString1000,
  NonNegativeInt,
  nullOr,
  sqliteFalse,
  sqliteTrue,
  String as Text,
  union,
  DateIso,
  Int
} from '@evolu/common'
import type { AppOwnerEvolu } from '@evolu/common'
import { createEvoluDeps, createRun } from '@evolu/web'
import { keep, read } from './stored.ts'
import { ordinal, sol3 } from './dates.ts'
import { changed, nameOf, newest, upgrade, VERSION, type Row, type Rows } from './versions.ts'
import { DAY, listOf, pattern, startAt, startOn } from './entries.ts'
export { dayOf, listOf, timeOf } from './entries.ts'

// the data, kept on this device in an encrypted sqlite database (evolu).
// the app talks only to this module, so the engine can be swapped later.

const AgendaId = id('Agenda')
export type AgendaId = typeof AgendaId.Output
export const DESCRIPTION_MAX = 20000 // characters in an entry's description
const Description = maxLength(DESCRIPTION_MAX)(Text)
const FolderId = id('Folder')
export type FolderId = typeof FolderId.Output
const ReminderId = id('Reminder')
export type ReminderId = typeof ReminderId.Output
// a folder's or notebook's color (none: plain)
export const COLORS = [
  'pink',
  'red',
  'orange',
  'yellow',
  'green',
  'cyan',
  'blue',
  'purple',
  'black',
  'gray',
  'white',
  'brown'
] as const
export type Color = (typeof COLORS)[number]
const Color = union(...COLORS)

const Schema = {
  agenda: {
    id: AgendaId,
    title: NonEmptyTrimmedString1000,
    description: nullOr(Description), // markdown
    tz: nullOr(NonEmptyTrimmedString100), // empty: floating, follows the user's time zone
    start: nullOr(NonNegativeInt), // YYYYDDDTTTTPPPP; empty: in the inbox
    end: nullOr(NonNegativeInt), // YYYYDDDTTTT; empty: 15 minutes after start (TTTT + 104)
    focus: nullOr(NonNegativeInt), // its place in focus, 1 to 5; empty: not in focus
    status: union('open', 'done', 'canceled'),
    folderOrder: nullOr(Int), // position inside its folder
    folder: nullOr(FolderId),
    // moments, in sol3 (UTC−12) as YYYYDDDTTTTTTTTT (9 Ts: steps of 86.4 µs)
    archivedSol3: nullOr(NonNegativeInt), // when it was archived; empty: not archived
    shreddedSol3: nullOr(NonNegativeInt), // when it was deleted forever (its content wiped); empty: not
    creationSol3: nullOr(NonNegativeInt) // when it was made, kept through backups
  },
  folder: {
    id: FolderId,
    name: NonEmptyTrimmedString100,
    type: union('folder', 'notebook'),
    color: nullOr(Color),
    order: nullOr(Int), // position in the folder list
    sort: nullOr(union('custom', 'time', 'title')), // how its entries (or notes) are sorted; empty: custom
    creationSol3: nullOr(NonNegativeInt) // as an entry's
  },
  // an entry's reminders, any number of them
  reminder: {
    id: ReminderId,
    entry: AgendaId,
    before: NonNegativeInt // DDDTTTT before the entry's start (days, and 1/10000s of a day)
  }
}

const query = createQueryBuilder(Schema)

// each older version's schema (see versions.ts), as much of it as it takes to read its rows
const SCHEMAS: Record<number, typeof Schema> = {
  1: {
    agenda: {
      ...Schema.agenda,
      archived: nullOr(NonNegativeInt),
      shredded: nullOr(NonNegativeInt),
      creation: nullOr(DateIso)
    },
    folder: { ...Schema.folder, creation: nullOr(DateIso) },
    reminder: Schema.reminder
  } as typeof Schema
}
const TABLES = ['folder', 'agenda', 'reminder'] as const
const counted = {
  agenda: query((db) => db.selectFrom('agenda').select(['id', 'updatedAt', 'createdAt'])),
  folder: query((db) => db.selectFrom('folder').select(['id', 'updatedAt', 'createdAt'])),
  reminder: query((db) => db.selectFrom('reminder').select(['id', 'updatedAt', 'createdAt']))
}
// each row here, by its id: when it was last edited (updatedAt is empty till a row's first change)
const edited = async (db: AppOwnerEvolu<typeof Schema>) =>
  new Map<unknown, string>(
    [
      ...(await db.loadQuery(counted.folder, { cache: false })),
      ...(await db.loadQuery(counted.agenda, { cache: false })),
      ...(await db.loadQuery(counted.reminder, { cache: false }))
    ].map((row) => [row.id, changed(row)])
  )

// rows (brought to the newest version) written here as they are: the trash stays trashed
function write(db: AppOwnerEvolu<typeof Schema>, rows: Rows) {
  let count = 0
  for (const table of TABLES)
    for (const row of rows[table]) {
      const values: Record<string, unknown> = {}
      const fits = Object.entries(Schema[table]).every(([column, type]) => {
        const valid = type.fromUnknown(row?.[column] ?? null)
        if (valid.ok) values[column] = valid.value
        return valid.ok
      })
      if (!fits) continue
      if (row.isDeleted === sqliteTrue || row.trashed === true) values.isDeleted = sqliteTrue
      db.upsert(table, values as never)
      count++
    }
  return count
}

// at a start: a database of an older version, still on this device, is merged into this one (through the steps
// to the newest; a row only if it's new here, or edited later than here), counted, and only then deleted (the app then opens again); until then it stays as it was, and
// the next start tries again. once moved, its folders in the browser's storage are removed, so nothing of it
// stays, not even freed bytes (nothing holds them then: it's never opened again)
const movedKey = (version: number) => (version === 1 ? 'moved' : `moved${version}`)
async function upgradeOld(db: AppOwnerEvolu<typeof Schema>, open: (version: number) => Promise<unknown>) {
  const root = await navigator.storage.getDirectory()
  const names: string[] = []
  for await (const name of (root as unknown as { keys(): AsyncIterable<string> }).keys()) names.push(name)
  for (let version = 1; version < VERSION; version++) {
    const folders = names.filter((name) => name.startsWith(`.${nameOf(version)}-`))
    if (!folders.length) continue
    if (read(movedKey(version))) {
      for (const name of folders) await root.removeEntry(name, { recursive: true }).catch(console.error)
      continue
    }
    const old = (await open(version)) as AppOwnerEvolu<typeof Schema>
    const all = (table: (typeof TABLES)[number]) =>
      old.loadQuery(
        createQueryBuilder(SCHEMAS[version])((db) => db.selectFrom(table).selectAll()),
        { cache: false }
      )
    const rows = {
      folder: [...(await all('folder'))],
      agenda: [...(await all('agenda'))],
      reminder: [...(await all('reminder'))]
    } as Rows
    write(db, newest(upgrade(rows, version), await edited(db))) // merged with what's here
    const here = await edited(db)
    if (!TABLES.every((table) => rows[table].every((row) => here.has(row.id)))) return // not all there: it stays
    keep(movedKey(version), '1')
    await old.deleteDatabase() // (the app opens again)
  }
}

// now, as a moment in sol3, from the finest clock there is; always later than the last one given here, so no two
// things are ever made at the same moment
let last = 0
const now = () => NonNegativeInt.orThrow((last = Math.max(sol3(performance.timeOrigin + performance.now()), last + 1)))

// what a list shows of each entry
const ENTRY = ['id', 'title', 'start', 'end', 'focus', 'folderOrder', 'status', 'archivedSol3', 'folder'] as const

// entries still in play: not in the trash, not archived (the agenda's days and lists start from these)
type Db = Parameters<Parameters<typeof query>[0]>[0]
const active = (db: Db) =>
  db.selectFrom('agenda').select(ENTRY).where('isDeleted', 'is not', sqliteTrue).where('archivedSol3', 'is', null)

// entries with no day and no folder
const inboxQuery = query((db) =>
  active(db).where('start', 'is', null).where('folder', 'is', null).orderBy('creationSol3')
)

export type Entry = typeof inboxQuery.Row
export type Status = NonNullable<Entry['status']>

// entries starting on a day (YYYYDDD), in order of time and position
const dayQuery = (oday: number) =>
  query((db) =>
    active(db)
      .where('start', '>=', NonNegativeInt.orThrow(oday * DAY))
      .where('start', '<', NonNegativeInt.orThrow((oday + 1) * DAY))
      .orderBy('start')
      .orderBy('creationSol3')
  )

// entries whose title or notes hold the text (any list, any status), newest first, as many as asked: the
// notes (in a notebook) for the me page, or everything else for the agenda
const searchQuery = (text: string, limit: number, notes: boolean) => {
  const like = pattern(text)
  return query((db) =>
    db
      .selectFrom('agenda')
      .select(ENTRY)
      .select('description')
      .where('isDeleted', 'is not', sqliteTrue)
      .where((where) => {
        const books = db.selectFrom('folder').select('id').where('type', '=', 'notebook')
        return notes
          ? where('folder', 'in', books)
          : where.or([where('folder', 'is', null), where('folder', 'not in', books)])
      })
      // sqlite's like(pattern, text, escape) is "text like pattern escape '!'"
      .where((where) =>
        where.or(
          (['title', 'description'] as const).map((column) =>
            where(where.fn('like', [where.val(like), column, where.val('!')]), '=', 1)
          )
        )
      )
      .orderBy('creationSol3', 'desc')
      .limit(limit)
  )
}

// open entries left on days before today (YYYYDDD), the latest first
const overdueQuery = (today: number) =>
  query((db) =>
    active(db)
      .where('status', '=', 'open')
      .where('start', 'is not', null)
      .where('start', '<', NonNegativeInt.orThrow(today * DAY))
      .orderBy('start', 'desc')
      .orderBy('creationSol3', 'desc')
  )

// one entry with its description, for its own screen
const entryQuery = (id: AgendaId) =>
  query((db) =>
    db
      .selectFrom('agenda')
      .select([...ENTRY, 'description', 'isDeleted'])
      .where('id', '=', id)
  )

// entries in a folder, in their folder order
const folderQuery = (folder: FolderId) =>
  query((db) => active(db).where('folder', '=', folder).orderBy('folderOrder').orderBy('creationSol3'))

// deleted entries, newest first
const trashQuery = query((db) =>
  db
    .selectFrom('agenda')
    .select(ENTRY)
    .where('isDeleted', 'is', sqliteTrue)
    .where('shreddedSol3', 'is', null)
    .orderBy('updatedAt', 'desc')
)

// archived entries, most recently archived first
const archiveQuery = query((db) =>
  db
    .selectFrom('agenda')
    .select(ENTRY)
    .where('isDeleted', 'is not', sqliteTrue)
    .where('archivedSol3', 'is not', null)
    .orderBy('archivedSol3', 'desc')
    .orderBy('updatedAt', 'desc')
)

// the open entries not deleted forever, with what places them in a list (for the lists' counts)
const openQuery = query((db) =>
  db
    .selectFrom('agenda')
    .select(['id', 'start', 'folder', 'archivedSol3', 'isDeleted'])
    .where('shreddedSol3', 'is', null)
    .where('status', '=', 'open')
)

// the entries in focus, in their places (open ones only, not archived, trashed or shredded)
const focusQuery = query((db) =>
  db
    .selectFrom('agenda')
    .select(ENTRY)
    .where('isDeleted', 'is not', sqliteTrue)
    .where('archivedSol3', 'is', null)
    .where('shreddedSol3', 'is', null)
    .where('status', '=', 'open')
    .where('focus', 'is not', null)
    .orderBy('focus')
)

// every entry's folder (a removed folder lets go of its entries)
const placesQuery = query((db) => db.selectFrom('agenda').select(['id', 'folder']).where('shreddedSol3', 'is', null))

// task folders, or notebooks, in their order
type FolderType = 'folder' | 'notebook'
const foldersQuery = (type: FolderType) =>
  query((db) =>
    db
      .selectFrom('folder')
      .select(['id', 'name', 'color', 'sort', 'order'])
      .where('isDeleted', 'is not', sqliteTrue)
      .where('type', '=', type)
      .orderBy('order')
      .orderBy('creationSol3')
  )
const taskFoldersQuery = foldersQuery('folder')
const notebooksQuery = foldersQuery('notebook')

export type Folder = typeof taskFoldersQuery.Row

// a notebook's notes, oldest first, with their text (for the cards)
const notesQuery = (notebook: FolderId) =>
  query((db) => active(db).select('description').where('folder', '=', notebook).orderBy('creationSol3'))

// anything at all saved on this device (deleted entries included)
const anyQuery = query((db) => db.selectFrom('agenda').select('id').limit(1))
const anyFolderQuery = query((db) => db.selectFrom('folder').select('id').limit(1))

export async function hasData() {
  const db = await evolu
  const [entries, folders] = await Promise.all([db.loadQuery(anyQuery), db.loadQuery(anyFolderQuery)])
  return entries.length > 0 || folders.length > 0
}

// why saving isn't working, if it isn't, in words the user can act on
export const problem = $state({ message: '' })

const CANT_SAVE = 'sorry, qalmos does not work in here, try another browser'

async function open() {
  try {
    const run = createRun(createEvoluDeps())
    run.deps.evoluError.subscribe(() => {
      const error = run.deps.evoluError.get()
      if (!error) return
      console.error(error)
      problem.message =
        error.type === 'OtherBuildRunningError' || error.type === 'DatabaseHeldError'
          ? 'qalmos is open in another tab or window. close it, then reload this one'
          : 'something went wrong with the data. close qalmos everywhere and open it again'
    })
    const config = {
      auth: { type: 'InstantStart' },
      createFirstAppOwner: true,
      transports: [] // only on this device for now: no sync yet
    } as const
    const app = await run.orThrow(createEvoluApp(Schema, { ...config, appName: AppName.orThrow(nameOf(VERSION)) }))
    const db = await app.current.get()!.evolu
    await upgradeOld(db, async (version) => {
      const old = await run.orThrow(
        createEvoluApp(SCHEMAS[version], { ...config, appName: AppName.orThrow(nameOf(version)) })
      )
      return old.current.get()!.evolu
    })
    db.devicePersistence.then((persistence) => {
      if (persistence === 'NotPersisted') problem.message = 'this browser keeps the data only until the tab closes'
    })
    return db
  } catch (error) {
    console.error(error)
    problem.message = CANT_SAVE
    throw error
  }
}

const evolu = browser ? open() : new Promise<never>(() => {})

// how many open entries each list holds: inbox, archive, trash and each folder (by its id);
// done and canceled ones never count
let counts = $state<Record<string, number>>({})
export const count = (list: List) => counts[list] ?? 0

if (browser) {
  evolu.then(async (db) => {
    const update = () => {
      const next: Record<string, number> = {}
      for (const entry of db.getQueryRows(openQuery)) {
        const list = listOf(entry)
        if (list) next[list] = (next[list] ?? 0) + 1
      }
      counts = next
    }
    db.subscribeQuery(openQuery)(update)
    await db.loadQuery(openQuery)
    update()
  })
}

/**
 * rows of a query that stay up to date; the query may depend on reactive state
 * (it's re-run when that changes). call it while a component initialises
 */
// (no query: no rows, like a search not typed yet)
function live<R>(observed: () => Parameters<Awaited<typeof evolu>['loadQuery']>[0] | null) {
  let rows: readonly R[] = $state.raw([])
  let loaded = $state(false) // the first rows arrived (till then, empty means "not yet", not "nothing")
  let pending = $state(false) // a query is being run (the first, or a new one: a search typed, a day picked)
  $effect(() => {
    const current = observed()
    if (!current) return void ((rows = []), (pending = false))
    pending = true
    let stop = () => {}
    let gone = false
    evolu.then((db) => {
      if (gone) return
      const update = () => (rows = db.getQueryRows(current) as readonly R[])
      stop = db.subscribeQuery(current)(update)
      db.loadQuery(current).then(() => {
        if (gone) return
        update()
        loaded = true
        pending = false
      })
    })
    return () => {
      gone = true
      stop()
    }
  })
  return {
    get rows() {
      return rows
    },
    get loaded() {
      return loaded
    },
    get pending() {
      return pending
    }
  }
}

// what a list in the main area can show
export type List = 'inbox' | 'trash' | 'archive' | FolderId

export const focusEntries = () => live<Entry>(() => focusQuery)

export const dayEntries = (on: () => Date) => live<Entry>(() => dayQuery(ordinal(on())))
export const overdueEntries = (today: () => Date) => live<Entry>(() => overdueQuery(ordinal(today())))
export const searchEntries = (asked: () => { text: string; limit: number; notes?: boolean } | null) =>
  live<Entry & { description: string | null }>(() => {
    const current = asked()
    return current ? searchQuery(current.text, current.limit, current.notes ?? false) : null
  })
export const listEntries = (list: () => List) =>
  live<Entry>(() => {
    const current = list()
    if (current === 'inbox') return inboxQuery
    if (current === 'trash') return trashQuery
    if (current === 'archive') return archiveQuery
    return folderQuery(current)
  })
export const folders = () => live<Folder>(() => taskFoldersQuery)
export const notebooks = () => live<Folder>(() => notebooksQuery)
export const notes = (notebook: () => FolderId | null) =>
  live<Entry & { description: string | null }>(() => {
    const current = notebook()
    return current ? notesQuery(current) : null
  })
export const entryDetails = (id: () => AgendaId) =>
  live<Entry & { description: string | null; isDeleted: unknown }>(() => entryQuery(id()))

// the lists in the folder bar's order, for sliding from one to the next (around the ends)
export function listOrder() {
  const all = folders()
  const lists = $derived<List[]>(['inbox', ...all.rows.map((folder) => folder.id), 'archive', 'trash'])
  return (list: List, delta: number) => {
    const index = Math.max(lists.indexOf(list), 0)
    return lists[(index + delta + lists.length * 2) % lists.length]
  }
}

export const TITLE_MAX = 1000 // characters in an entry's title

/**
 * a new open entry; tells whether it was saved. in the inbox without a day, or on that day, where
 * time is the fraction of a fixed 24-hour day (0: the whole day); or in the list given
 */
export async function add(title: string, on?: Date, time = 0, list?: List) {
  const valid = NonEmptyTrimmedString1000.fromUnknown(title.trim())
  if (!valid.ok) return false
  const db = await evolu
  // on a day: at that time (entries at the same time stay in the order they were added)
  const start = on ? startAt(on, time) : null
  // in a list: the folder, the archive or the trash shown (the inbox needs nothing)
  const folder = list && list !== 'inbox' && list !== 'archive' && list !== 'trash' ? list : null
  const archivedSol3 = list === 'archive' ? now() : null
  const { id } = db.insert('agenda', {
    creationSol3: now(),
    title: valid.value,
    status: 'open',
    start: start === null ? null : NonNegativeInt.orThrow(start),
    folder,
    archivedSol3
  })
  if (list === 'trash') db.update('agenda', { id, isDeleted: sqliteTrue })
  return true
}

// open → done; done or canceled → open
// a new order, moved by hand: a day's entries number their start's position (PPPP), whatever their time;
// a list's entries and notes, their order; the ones in focus, their place in it
export async function reorderDay(rows: Entry[]) {
  const db = await evolu
  rows.forEach((row, index) => {
    if (row.start !== null)
      db.update('agenda', {
        id: row.id,
        start: NonNegativeInt.orThrow(Math.floor(row.start / 10_000) * 10_000 + index + 1)
      })
  })
}
export async function reorderList(rows: Entry[]) {
  const db = await evolu
  rows.forEach(
    (row, index) =>
      row.folderOrder !== index + 1 && db.update('agenda', { id: row.id, folderOrder: Int.orThrow(index + 1) })
  )
}
// by time, moved among the same time: their start's position (PPPP), each time on its own; with no day,
// their order
export async function reorderByTime(rows: Entry[]) {
  const db = await evolu
  const counts = new Map<number | null, number>()
  for (const row of rows) {
    const time = row.start === null ? null : Math.floor(row.start / 10_000)
    const place = (counts.get(time) ?? 0) + 1
    counts.set(time, place)
    if (time === null) db.update('agenda', { id: row.id, folderOrder: Int.orThrow(place) })
    else db.update('agenda', { id: row.id, start: NonNegativeInt.orThrow(time * 10_000 + place) })
  }
}
export async function reorderFocus(rows: Entry[]) {
  const db = await evolu
  rows.forEach((row, index) => db.update('agenda', { id: row.id, focus: NonNegativeInt.orThrow(index + 1) }))
}

// focus holds up to 5 entries, in places 1 to 5
export const FOCUS = 5

// into focus, at its end (false: focus is full), or out of it
export async function toggleFocus(entry: Entry) {
  if (entry.focus !== null) return void (await leaveFocus(entry))
  const db = await evolu
  const focused = await db.loadQuery(focusQuery, { cache: false })
  if (focused.length >= FOCUS) return false
  db.update('agenda', { id: entry.id, focus: NonNegativeInt.orThrow(focused.length + 1) })
  return true
}

// out of focus (done, for a task, when asked), the ones after it moving up a place
export async function leaveFocus(entry: Entry, done = false) {
  const db = await evolu
  const focused = await db.loadQuery(focusQuery, { cache: false })
  db.update('agenda', { id: entry.id, focus: null, ...(done && { status: 'done' as const }) })
  focused
    .filter((other) => other.id !== entry.id)
    .forEach((other, index) => {
      if (other.focus !== index + 1) db.update('agenda', { id: other.id, focus: NonNegativeInt.orThrow(index + 1) })
    })
}

export async function toggleDone(entry: Entry) {
  const db = await evolu
  db.update('agenda', {
    id: entry.id,
    status: entry.status === 'open' ? 'done' : 'open'
  })
}

// a new title (an empty one isn't saved: the entry keeps its last); line breaks become spaces
export async function rename(id: AgendaId, title: string) {
  const valid = NonEmptyTrimmedString1000.fromUnknown(title.replace(/\s*\n\s*/g, ' ').trim())
  if (!valid.ok) return
  const db = await evolu
  db.update('agenda', { id, title: valid.value })
}

// a new description (empty: none)
export async function describe(id: AgendaId, text: string) {
  const valid = Description.fromUnknown(text)
  if (!valid.ok) return
  const db = await evolu
  db.update('agenda', { id, description: text.trim() ? valid.value : null })
}

export async function setStatus(id: AgendaId, status: Status) {
  const db = await evolu
  db.update('agenda', { id, status })
}

// done ↔ canceled
export async function toggleCanceled(entry: Entry) {
  const db = await evolu
  db.update('agenda', {
    id: entry.id,
    status: entry.status === 'canceled' ? 'done' : 'canceled'
  })
}

// into the archive (when it's archived), or back out of it
export async function toggleArchived(entry: Entry) {
  const archivedSol3 = entry.archivedSol3 === null ? now() : null
  const db = await evolu
  db.update('agenda', { id: entry.id, archivedSol3 })
}

// into a folder, or out of any (keeping its day, if it has one)
// an entry's reminders, the one ringing first (furthest before its start) first
const remindersQuery = (entry: AgendaId) =>
  query((db) =>
    db
      .selectFrom('reminder')
      .select(['id', 'before'])
      .where('entry', '=', entry)
      .where('isDeleted', 'is not', sqliteTrue)
      .orderBy('before', 'desc')
  )
export type Reminder = typeof remindersQuery extends (entry: AgendaId) => infer Q
  ? Q extends { Row: infer R }
    ? R
    : never
  : never
export const reminders = (entry: () => AgendaId | null | undefined) =>
  live<Reminder>(() => {
    const id = entry()
    return id ? remindersQuery(id) : null
  })

// a reminder more, so long before its start (DDDTTTT); one already there isn't made twice, and there are
// REMINDERS at most
export const REMINDERS = 10
export async function addReminder(entry: AgendaId, before: number, have: readonly Reminder[]) {
  if (have.length >= REMINDERS || have.some((reminder) => reminder.before === before)) return
  const db = await evolu
  db.insert('reminder', { entry, before: NonNegativeInt.orThrow(before) })
}
export async function removeReminder(id: ReminderId) {
  const db = await evolu
  db.update('reminder', { id, isDeleted: sqliteTrue })
}

// into a folder, or out of one; into a notebook, it becomes a note: never done or canceled, so open again
export async function moveToFolder(entry: Entry, folder: FolderId | null) {
  const db = await evolu
  const books = folder ? await db.loadQuery(notebooksQuery, { cache: false }) : []
  const note = books.some((book) => book.id === folder)
  db.update('agenda', { id: entry.id, folder, ...(note && { status: 'open' as const }) })
}

// off its day, back to the inbox (or to its folder's list, if it has one)
export async function unschedule(entry: Entry) {
  const db = await evolu
  db.update('agenda', { id: entry.id, start: null, end: null })
}

// onto another day, keeping its position, and its time unless a new one is given (a fraction of the day;
// 0: the whole day, as for an entry that had no day); a new time drops its end (15 minutes, again)
export async function moveTo(entry: Entry, on: Date, time?: number) {
  const oday = ordinal(on)
  const start = time === undefined ? startOn(on, entry.start) : startAt(on, time) + ((entry.start ?? 0) % 10_000)
  const end = entry.end === null || time !== undefined ? null : oday * 10_000 + (entry.end % 10_000)
  const db = await evolu
  db.update('agenda', {
    id: entry.id,
    start: NonNegativeInt.orThrow(start),
    end: end === null ? null : NonNegativeInt.orThrow(end)
  })
}

// to the trash
export async function trash(entry: Entry) {
  const db = await evolu
  db.update('agenda', { id: entry.id, isDeleted: sqliteTrue })
}

// out of the trash
export async function untrash(entry: Entry) {
  const db = await evolu
  db.update('agenda', { id: entry.id, isDeleted: sqliteFalse })
}

// deleted forever: Evolu never forgets a row, so its content is wiped and it leaves the trash
export async function shred(entries: readonly Entry[]) {
  const db = await evolu
  const shreddedSol3 = now()
  for (const { id } of entries) {
    db.update('agenda', {
      id,
      title: NonEmptyTrimmedString1000.orThrow('-'),
      description: null,
      tz: null,
      start: null,
      end: null,
      folder: null,
      archivedSol3: null,
      shreddedSol3,
      isDeleted: sqliteTrue
    })
    for (const reminder of await db.loadQuery(remindersQuery(id), { cache: false }))
      db.update('reminder', { id: reminder.id, isDeleted: sqliteTrue })
  }
}

// a new task folder or notebook, after the others; gives its id
export async function addFolder(name: string, color: Color | null = null, type: FolderType = 'folder') {
  const valid = NonEmptyTrimmedString100.fromUnknown(name.trim())
  if (!valid.ok) return null
  const db = await evolu
  const order = Int.orThrow((await db.loadQuery(foldersQuery(type))).length)
  return db.insert('folder', { name: valid.value, type, color, order, creationSol3: now() }).id
}

// a folder's (or notebook's) new name and color
// how a folder's entries (or a notebook's notes) are sorted: kept with it
// folders (or notebooks) moved by hand: their order
export async function reorderFolders(rows: { id: FolderId; order: number | null }[]) {
  const db = await evolu
  rows.forEach((row, index) => row.order !== index && db.update('folder', { id: row.id, order: Int.orThrow(index) }))
}

export async function sortFolder(id: FolderId, sort: 'custom' | 'time' | 'title') {
  const db = await evolu
  db.update('folder', { id, sort })
}

export async function editFolder(id: FolderId, name: string, color: Color | null) {
  const valid = NonEmptyTrimmedString100.fromUnknown(name.trim())
  if (valid.ok) (await evolu).update('folder', { id, name: valid.value, color })
}

// notes always have a notebook: the first one, 📒 notes, comes by itself (and again if all are deleted)
export const FIRST_NOTEBOOK = '📒 notes'
let making: Promise<FolderId | null> | null = null
export async function firstNotebook() {
  const db = await evolu
  const [first] = await db.loadQuery(notebooksQuery, { cache: false }) // fresh: one may have just been made
  if (first) return first.id
  making ??= addFolder(FIRST_NOTEBOOK, null, 'notebook').finally(() => (making = null))
  return making
}

// everything on this device deleted (the app then opens again, empty): to start clean, as before importing a
// backup. gives whether it went
export async function deleteEverything() {
  const db = await evolu
  return (await db.deleteDatabase()).ok
}

// a folder goes; its entries (archived and trashed too) go back to the inbox
export async function removeFolder(id: FolderId) {
  const db = await evolu
  for (const entry of await db.loadQuery(placesQuery)) {
    if (entry.folder === id) db.update('agenda', { id: entry.id, folder: null })
  }
  db.update('folder', { id, isDeleted: sqliteTrue })
}

// entries whose folder or notebook is gone (a note typed into a notebook as it was deleted, an imported
// one whose folder didn't come) come back: into the inbox, as a deleted folder's do. gives how many
export async function rehome() {
  const db = await evolu
  const places = new Set((await db.loadQuery(liveFoldersQuery, { cache: false })).map((folder) => folder.id))
  let count = 0
  for (const entry of await db.loadQuery(placesQuery, { cache: false }))
    if (entry.folder && !places.has(entry.folder)) {
      db.update('agenda', { id: entry.id, folder: null })
      count++
    }
  return count
}
const liveFoldersQuery = query((db) => db.selectFrom('folder').select('id').where('isDeleted', 'is not', sqliteTrue))
if (browser) rehome() // at each start, wherever qalmos opens

// a backup: every folder and entry, in the order they were made, as plain data. the trash comes along
// (marked trashed); what's deleted forever, or a deleted folder, doesn't
const BACKUP = { app: 'qalmos', version: VERSION } // (a backup's version: the database's, see versions.ts)
const backupQuery = {
  folder: query((db) =>
    db.selectFrom('folder').selectAll().where('isDeleted', 'is not', sqliteTrue).orderBy('creationSol3')
  ),
  agenda: query((db) => db.selectFrom('agenda').selectAll().where('shreddedSol3', 'is', null).orderBy('creationSol3')),
  reminder: query((db) => db.selectFrom('reminder').selectAll().where('isDeleted', 'is not', sqliteTrue))
}
// what's deleted here (trashed, deleted forever): a backup doesn't bring it back
const deletedQuery = {
  folder: query((db) => db.selectFrom('folder').select('id').where('isDeleted', 'is', sqliteTrue)),
  agenda: query((db) => db.selectFrom('agenda').select('id').where('isDeleted', 'is', sqliteTrue)),
  reminder: query((db) => db.selectFrom('reminder').select('id').where('isDeleted', 'is', sqliteTrue))
}
type Table = keyof typeof Schema

export async function exportData() {
  const db = await evolu
  const data: Record<string, Record<string, unknown>[]> = {}
  for (const table of Object.keys(Schema) as Table[]) {
    const columns = Object.keys(Schema[table])
    const rows: readonly Record<string, unknown>[] = await db.loadQuery(
      backupQuery[table] as typeof backupQuery.folder,
      { cache: false }
    )
    data[table] = rows.map((row) => ({
      ...Object.fromEntries(columns.map((column) => [column, row[column] ?? null])),
      ...('creationSol3' in Schema[table] && {
        creationSol3: row.creationSol3 ?? sol3(new Date(row.createdAt as string))
      }),
      ...(row.isDeleted === sqliteTrue && { trashed: true })
    }))
  }
  return { ...BACKUP, exported: new Date().toISOString(), data }
}

// a backup brought back: its rows join what's here (one already here, by its id, takes the backup's values,
// unless it's deleted here: then it stays so); trashed ones come back to the trash; a row that doesn't fit
// the tables is left out. gives how many came in, or null if it isn't a backup
export async function importData(backup: unknown) {
  const { app, version, data } = (backup ?? {}) as { app?: unknown; version?: unknown; data?: Record<string, unknown> }
  if (app !== BACKUP.app || typeof data !== 'object' || data === null) return null
  const from = typeof version === 'number' && version >= 1 && version <= VERSION ? version : 1
  const db = await evolu
  // all that's read first, then every change at once (no wait between: the lists never see a step halfway,
  // as no notebook while the first 📒 has gone and the backup's haven't come yet)
  const books = await db.loadQuery(notebooksQuery, { cache: false })
  const used = new Set((await db.loadQuery(placesQuery, { cache: false })).map((entry) => entry.folder))
  const deleted: Record<string, Set<unknown>> = {}
  for (const table of Object.keys(Schema) as Table[])
    deleted[table] = new Set(
      (await db.loadQuery(deletedQuery[table] as typeof deletedQuery.folder, { cache: false })).map((row) => row.id)
    )

  // its rows, brought to the newest version; what's deleted here stays so
  const table = (name: (typeof TABLES)[number]) =>
    (Array.isArray(data[name]) ? (data[name] as Row[]) : []).filter(
      (row) => typeof row === 'object' && row !== null && !deleted[name].has(row.id)
    )
  const count = write(
    db,
    upgrade({ folder: table('folder'), agenda: table('agenda'), reminder: table('reminder') }, from)
  )
  // the one that came by itself (📒 notes, or 📒 as it was first named), still empty, gives way to the backup's
  const brought = (data.folder as { type?: unknown }[] | undefined)?.some((folder) => folder?.type === 'notebook')
  if (brought)
    for (const book of books)
      if ((book.name === FIRST_NOTEBOOK || book.name === '📒') && !used.has(book.id))
        db.update('folder', { id: book.id, isDeleted: sqliteTrue })
  return count
}
