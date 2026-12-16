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
  Int
} from '@evolu/common'
import { createEvoluDeps, createRun } from '@evolu/web'
import { dayFraction, fromOrdinal, ordinal } from './dates.ts'

// the data, kept on this device in an encrypted sqlite database (evolu).
// the app talks only to this module, so the engine can be swapped later.

const AgendaId = id('Agenda')
export type AgendaId = typeof AgendaId.Output
export const DESCRIPTION = 20000 // characters in an entry's description
const Description = maxLength(DESCRIPTION)(Text)
const FolderId = id('Folder')
export type FolderId = typeof FolderId.Output

const Schema = {
  agenda: {
    id: AgendaId,
    title: NonEmptyTrimmedString1000,
    description: nullOr(Description), // markdown
    tz: nullOr(NonEmptyTrimmedString100), // empty: floating, follows the user's time zone
    start: nullOr(NonNegativeInt), // YYYYDDDTTTTPPPP; empty: in the inbox
    end: nullOr(NonNegativeInt), // YYYYDDDTTTT; empty: 15 minutes after start (TTTT + 104)
    status: union('open', 'done', 'canceled'),
    order: nullOr(Int), // position inside its folder
    folder: nullOr(FolderId),
    archived: nullOr(NonNegativeInt), // YYYYDDDTTTTT when it was archived (5 Ts: to under a second); empty: not archived
    shredded: nullOr(NonNegativeInt) // YYYYDDDTTTTT when it was deleted forever (its content wiped); empty: not
  },
  folder: {
    id: FolderId,
    name: NonEmptyTrimmedString100,
    type: union('folder', 'notebook'),
    order: nullOr(Int) // position in the folder list
  }
}

const query = createQueryBuilder(Schema)

// what a list shows of each entry
const ENTRY = ['id', 'title', 'start', 'end', 'status', 'archived', 'folder'] as const

// entries with no day and no folder
const inboxQuery = query((db) =>
  db
    .selectFrom('agenda')
    .select(ENTRY)
    .where('isDeleted', 'is not', sqliteTrue)
    .where('archived', 'is', null)
    .where('start', 'is', null)
    .where('folder', 'is', null)
    .orderBy('createdAt')
)

export type Entry = typeof inboxQuery.Row
export type Status = NonNullable<Entry['status']>

// entries starting on a day (YYYYDDD), in order of time and position
const dayQuery = (oday: number) =>
  query((db) =>
    db
      .selectFrom('agenda')
      .select(ENTRY)
      .where('isDeleted', 'is not', sqliteTrue)
      .where('archived', 'is', null)
      .where('start', '>=', NonNegativeInt.orThrow(oday * 100_000_000))
      .where('start', '<', NonNegativeInt.orThrow((oday + 1) * 100_000_000))
      .orderBy('start')
      .orderBy('createdAt')
  )

// what's typed, as a pattern: "." is any one character, ".*" any number of them, the rest is itself
// (% and _ too, which sql would take as those: they're escaped, with a !)
export const pattern = (text: string) => `%${text.replace(/[!%_]/g, '!$&').replace(/\.\*/g, '%').replace(/\./g, '_')}%`

// entries whose title or notes hold the text (any list, any status), newest first, as many as asked
const searchQuery = (text: string, limit: number) => {
  const like = pattern(text)
  return query((db) =>
    db
      .selectFrom('agenda')
      .select(ENTRY)
      .where('isDeleted', 'is not', sqliteTrue)
      // sqlite's like(pattern, text, escape) is "text like pattern escape '!'"
      .where((where) =>
        where.or(
          (['title', 'description'] as const).map((column) =>
            where(where.fn('like', [where.val(like), column, where.val('!')]), '=', 1)
          )
        )
      )
      .orderBy('createdAt', 'desc')
      .limit(limit)
  )
}

// open entries left on days before today (YYYYDDD), the latest first
const overdueQuery = (today: number) =>
  query((db) =>
    db
      .selectFrom('agenda')
      .select(ENTRY)
      .where('isDeleted', 'is not', sqliteTrue)
      .where('archived', 'is', null)
      .where('status', '=', 'open')
      .where('start', 'is not', null)
      .where('start', '<', NonNegativeInt.orThrow(today * 100_000_000))
      .orderBy('start', 'desc')
      .orderBy('createdAt', 'desc')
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
  query((db) =>
    db
      .selectFrom('agenda')
      .select(ENTRY)
      .where('isDeleted', 'is not', sqliteTrue)
      .where('archived', 'is', null)
      .where('folder', '=', folder)
      .orderBy('order')
      .orderBy('createdAt')
  )

// deleted entries, newest first
const trashQuery = query((db) =>
  db
    .selectFrom('agenda')
    .select(ENTRY)
    .where('isDeleted', 'is', sqliteTrue)
    .where('shredded', 'is', null)
    .orderBy('updatedAt', 'desc')
)

// archived entries, most recently archived first
const archiveQuery = query((db) =>
  db
    .selectFrom('agenda')
    .select(ENTRY)
    .where('isDeleted', 'is not', sqliteTrue)
    .where('archived', 'is not', null)
    .orderBy('archived', 'desc')
    .orderBy('updatedAt', 'desc')
)

// the open entries not deleted forever, with what places them in a list (for the lists' counts)
const openQuery = query((db) =>
  db
    .selectFrom('agenda')
    .select(['id', 'start', 'folder', 'archived', 'isDeleted'])
    .where('shredded', 'is', null)
    .where('status', '=', 'open')
)

// every entry's folder (a removed folder lets go of its entries)
const placesQuery = query((db) => db.selectFrom('agenda').select(['id', 'folder']).where('shredded', 'is', null))

// task folders (not notebooks), in their order
const foldersQuery = query((db) =>
  db
    .selectFrom('folder')
    .select(['id', 'name'])
    .where('isDeleted', 'is not', sqliteTrue)
    .where('type', '=', 'folder')
    .orderBy('order')
    .orderBy('name')
)

export type Folder = typeof foldersQuery.Row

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
    const app = await run.orThrow(
      createEvoluApp(Schema, {
        appName: AppName.orThrow('qalmos'),
        auth: { type: 'InstantStart' },
        createFirstAppOwner: true,
        transports: [] // only on this device for now: no sync yet
      })
    )
    const db = await app.current.get()!.evolu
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
  $effect(() => {
    const current = observed()
    if (!current) return void (rows = [])
    let stop = () => {}
    let gone = false
    evolu.then((db) => {
      if (gone) return
      const update = () => (rows = db.getQueryRows(current) as readonly R[])
      stop = db.subscribeQuery(current)(update)
      db.loadQuery(current).then(() => {
        update()
        loaded = true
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
    }
  }
}

// what a list in the main area can show
export type List = 'inbox' | 'trash' | 'archive' | FolderId

export const dayEntries = (on: () => Date) => live<Entry>(() => dayQuery(ordinal(on())))
export const overdueEntries = (today: () => Date) => live<Entry>(() => overdueQuery(ordinal(today())))
export const searchEntries = (asked: () => { text: string; limit: number } | null) =>
  live<Entry>(() => {
    const current = asked()
    return current ? searchQuery(current.text, current.limit) : null
  })
export const listEntries = (list: () => List) =>
  live<Entry>(() => {
    const current = list()
    if (current === 'inbox') return inboxQuery
    if (current === 'trash') return trashQuery
    if (current === 'archive') return archiveQuery
    return folderQuery(current)
  })
export const folders = () => live<Folder>(() => foldersQuery)
export const entryDetails = (id: () => AgendaId) =>
  live<Entry & { description: string | null; isDeleted: unknown }>(() => entryQuery(id()))

// the list an entry is in: the trash, the archive, its folder, or the inbox (none: it's only on a day)
export function listOf(entry: {
  start: number | null
  folder: FolderId | null
  archived: number | null
  isDeleted: unknown
}): List | null {
  if (entry.isDeleted === sqliteTrue) return 'trash'
  if (entry.archived !== null) return 'archive'
  return entry.folder ?? (entry.start === null ? 'inbox' : null)
}

// the lists in the folder bar's order, for sliding from one to the next (around the ends)
export function listOrder() {
  const all = folders()
  const lists = $derived<List[]>(['inbox', ...all.rows.map((folder) => folder.id), 'archive', 'trash'])
  return (list: List, delta: number) => {
    const index = Math.max(lists.indexOf(list), 0)
    return lists[(index + delta + lists.length * 2) % lists.length]
  }
}

// an entry's start (YYYYDDDTTTTPPPP) in parts: its day, and its time as the fraction of the day
// (null for the whole day, TTTT 0000)
export const dayOf = (entry: Entry) =>
  entry.start === null ? null : fromOrdinal(Math.floor(entry.start / 100_000_000))
export function timeOf(entry: Entry) {
  const tttt = entry.start === null ? 0 : Math.floor(entry.start / 10_000) % 10_000
  return tttt === 0 ? null : tttt / 10_000
}

export const TITLE = 1000 // characters in an entry's title

/**
 * a new open entry; tells whether it was saved. in the inbox without a day, or on that day, where
 * time is the fraction of a fixed 24-hour day (0: the whole day); or in the list given
 */
export async function add(title: string, on?: Date, time = 0, list?: List) {
  const valid = NonEmptyTrimmedString1000.fromUnknown(title.trim())
  if (!valid.ok) return false
  const db = await evolu
  // on a day: at that time (entries at the same time stay in the order they were added)
  const start = on ? (ordinal(on) * 10_000 + Math.round(time * 10_000)) * 10_000 : null
  // in a list: the folder, the archive or the trash shown (the inbox needs nothing)
  const folder = list && list !== 'inbox' && list !== 'archive' && list !== 'trash' ? list : null
  const archived = list === 'archive' ? NonNegativeInt.orThrow(moment(new Date())) : null
  const { id } = db.insert('agenda', {
    title: valid.value,
    status: 'open',
    start: start === null ? null : NonNegativeInt.orThrow(start),
    folder,
    archived
  })
  if (list === 'trash') db.update('agenda', { id, isDeleted: sqliteTrue })
  return true
}

// open → done; done or canceled → open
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

// the moment as YYYYDDDTTTTT (TTTTT: the % of the day, one more digit than in start: under a second)
function moment(date: Date) {
  return ordinal(date) * 100_000 + Math.min(Math.floor(dayFraction(date) * 100_000), 99_999)
}

// into the archive (when it's archived), or back out of it
export async function toggleArchived(entry: Entry) {
  const archived = entry.archived === null ? NonNegativeInt.orThrow(moment(new Date())) : null
  const db = await evolu
  db.update('agenda', { id: entry.id, archived })
}

// into a folder, or out of any (keeping its day, if it has one)
export async function moveToFolder(entry: Entry, folder: FolderId | null) {
  const db = await evolu
  db.update('agenda', { id: entry.id, folder })
}

// off its day, back to the inbox (or to its folder's list, if it has one)
export async function unschedule(entry: Entry) {
  const db = await evolu
  db.update('agenda', { id: entry.id, start: null, end: null })
}

// onto another day, keeping its time and position (an entry without a day lands on the whole day)
export async function moveTo(entry: Entry, on: Date) {
  const oday = ordinal(on)
  const start = oday * 100_000_000 + ((entry.start ?? 0) % 100_000_000)
  const end = entry.end === null ? null : oday * 10_000 + (entry.end % 10_000)
  const db = await evolu
  db.update('agenda', {
    id: entry.id,
    start: NonNegativeInt.orThrow(start),
    end: end === null ? null : NonNegativeInt.orThrow(end)
  })
}

// to the trash
export async function remove(entry: Entry) {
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
  const shredded = NonNegativeInt.orThrow(moment(new Date()))
  for (const { id } of entries) {
    db.update('agenda', {
      id,
      title: NonEmptyTrimmedString1000.orThrow('-'),
      description: null,
      tz: null,
      start: null,
      end: null,
      folder: null,
      archived: null,
      shredded,
      isDeleted: sqliteTrue
    })
  }
}

// a new task folder, after the others; gives its id
export async function addFolder(name: string) {
  const valid = NonEmptyTrimmedString100.fromUnknown(name.trim())
  if (!valid.ok) return null
  const db = await evolu
  const order = Int.orThrow((await db.loadQuery(foldersQuery)).length)
  return db.insert('folder', { name: valid.value, type: 'folder', order }).id
}

// a folder's new name
export async function renameFolder(id: FolderId, name: string) {
  const valid = NonEmptyTrimmedString100.fromUnknown(name.trim())
  if (valid.ok) (await evolu).update('folder', { id, name: valid.value })
}

// a folder goes; its entries (archived and trashed too) go back to the inbox
export async function removeFolder(id: FolderId) {
  const db = await evolu
  for (const entry of await db.loadQuery(placesQuery)) {
    if (entry.folder === id) db.update('agenda', { id: entry.id, folder: null })
  }
  db.update('folder', { id, isDeleted: sqliteTrue })
}
