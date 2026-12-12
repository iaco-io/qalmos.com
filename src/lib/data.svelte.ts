import { browser } from '$app/env';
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
} from '@evolu/common';
import { createEvoluDeps, createRun } from '@evolu/web';

// the data, kept on this device in an encrypted sqlite database (evolu).
// the app talks only to this module, so the engine can be swapped later.

const AgendaId = id('Agenda');
const FolderId = id('Folder');

const Schema = {
  agenda: {
    id: AgendaId,
    title: NonEmptyTrimmedString1000,
    description: nullOr(maxLength(20000)(Text)), // markdown
    tz: nullOr(NonEmptyTrimmedString100), // empty: floating, follows the user's time zone
    start: nullOr(NonNegativeInt), // YYYYDDDTTTTPPPP; empty: in the inbox
    end: nullOr(NonNegativeInt), // YYYYDDDTTTT; empty: 15 minutes after start (TTTT + 104)
    status: union('open', 'done', 'canceled', 'event'),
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
};

const query = createQueryBuilder(Schema);

// entries with no day and no folder (the count shows only the open ones)
const inboxQuery = query((db) =>
  db
    .selectFrom('agenda')
    .select(['id', 'title', 'start', 'end', 'status', 'archived', 'folder'])
    .where('isDeleted', 'is not', sqliteTrue)
    .where('archived', 'is', null)
    .where('start', 'is', null)
    .where('folder', 'is', null)
    .where('status', 'in', ['open', 'done'])
    .orderBy('createdAt')
);

export type Entry = typeof inboxQuery.Row;

// entries starting on a day (YYYYDDD), in order of time and position
const dayQuery = (oday: number) =>
  query((db) =>
    db
      .selectFrom('agenda')
      .select(['id', 'title', 'start', 'end', 'status', 'archived', 'folder'])
      .where('isDeleted', 'is not', sqliteTrue)
      .where('archived', 'is', null)
      .where('start', '>=', NonNegativeInt.orThrow(oday * 100_000_000))
      .where('start', '<', NonNegativeInt.orThrow((oday + 1) * 100_000_000))
      .orderBy('start')
      .orderBy('createdAt')
  );

// open entries left on days before today (YYYYDDD), the latest first
const overdueQuery = (today: number) =>
  query((db) =>
    db
      .selectFrom('agenda')
      .select(['id', 'title', 'start', 'end', 'status', 'archived', 'folder'])
      .where('isDeleted', 'is not', sqliteTrue)
      .where('archived', 'is', null)
      .where('status', '=', 'open')
      .where('start', 'is not', null)
      .where('start', '<', NonNegativeInt.orThrow(today * 100_000_000))
      .orderBy('start', 'desc')
      .orderBy('createdAt', 'desc')
  );

// entries in a folder, in their folder order
const folderQuery = (folder: FolderId) =>
  query((db) =>
    db
      .selectFrom('agenda')
      .select(['id', 'title', 'start', 'end', 'status', 'archived', 'folder'])
      .where('isDeleted', 'is not', sqliteTrue)
      .where('archived', 'is', null)
      .where('folder', '=', folder)
      .orderBy('order')
      .orderBy('createdAt')
  );

// deleted entries, newest first
const trashQuery = query((db) =>
  db
    .selectFrom('agenda')
    .select(['id', 'title', 'start', 'end', 'status', 'archived', 'folder'])
    .where('isDeleted', 'is', sqliteTrue)
    .where('shredded', 'is', null)
    .orderBy('updatedAt', 'desc')
);

// archived entries, most recently archived first
const archiveQuery = query((db) =>
  db
    .selectFrom('agenda')
    .select(['id', 'title', 'start', 'end', 'status', 'archived', 'folder'])
    .where('isDeleted', 'is not', sqliteTrue)
    .where('archived', 'is not', null)
    .orderBy('archived', 'desc')
    .orderBy('updatedAt', 'desc')
);

// every entry not deleted forever, with what places it in a list (for the lists' counts)
const placesQuery = query((db) =>
  db
    .selectFrom('agenda')
    .select(['id', 'start', 'status', 'folder', 'archived', 'isDeleted'])
    .where('shredded', 'is', null)
);

// task folders (not notebooks), in their order
const foldersQuery = query((db) =>
  db
    .selectFrom('folder')
    .select(['id', 'name'])
    .where('isDeleted', 'is not', sqliteTrue)
    .where('type', '=', 'folder')
    .orderBy('order')
    .orderBy('name')
);

export type Folder = typeof foldersQuery.Row;

// anything at all saved on this device (deleted entries included)
const anyQuery = query((db) => db.selectFrom('agenda').select('id').limit(1));
const anyFolderQuery = query((db) => db.selectFrom('folder').select('id').limit(1));

export async function hasData() {
  const db = await evolu;
  const [entries, folders] = await Promise.all([db.loadQuery(anyQuery), db.loadQuery(anyFolderQuery)]);
  return entries.length > 0 || folders.length > 0;
}
export type FolderId = typeof FolderId.Output;

// why saving isn't working, if it isn't, in words the user can act on
export const problem = $state({ message: '' });

const CANT_SAVE = 'sorry, qalmos does not work in here, try another browser';

async function open() {
  try {
    const run = createRun(createEvoluDeps());
    run.deps.evoluError.subscribe(() => {
      const error = run.deps.evoluError.get();
      if (!error) return;
      console.error(error);
      problem.message =
        error.type === 'OtherBuildRunningError' || error.type === 'DatabaseHeldError'
          ? 'qalmos is open in another tab or window. close it, then reload this one'
          : 'something went wrong with the data. close qalmos everywhere and open it again';
    });
    const app = await run.orThrow(
      createEvoluApp(Schema, {
        appName: AppName.orThrow('qalmos'),
        auth: { type: 'InstantStart' },
        createFirstAppOwner: true,
        transports: [] // only on this device for now: no sync yet
      })
    );
    const db = await app.current.get()!.evolu;
    db.devicePersistence.then((persistence) => {
      if (persistence === 'NotPersisted') problem.message = 'this browser keeps the data only until the tab closes';
    });
    return db;
  } catch (error) {
    console.error(error);
    problem.message = CANT_SAVE;
    throw error;
  }
}

const evolu = browser ? open() : new Promise<never>(() => {});

// how many entries wait in the inbox
export const inbox = $state({ count: 0 });

if (browser) {
  evolu.then(async (db) => {
    const update = () => (inbox.count = db.getQueryRows(inboxQuery).filter((entry) => entry.status === 'open').length);
    db.subscribeQuery(inboxQuery)(update);
    await db.loadQuery(inboxQuery);
    update();
  });
}

/**
 * rows of a query that stay up to date; the query may depend on reactive state
 * (it's re-run when that changes). call it while a component initialises
 */
function live<R>(observed: () => Parameters<Awaited<typeof evolu>['loadQuery']>[0]) {
  let rows: readonly R[] = $state.raw([]);
  let loaded = $state(false); // the first rows arrived (till then, empty means "not yet", not "nothing")
  $effect(() => {
    const current = observed();
    let stop = () => {};
    let gone = false;
    evolu.then((db) => {
      if (gone) return;
      const update = () => (rows = db.getQueryRows(current) as readonly R[]);
      stop = db.subscribeQuery(current)(update);
      db.loadQuery(current).then(() => {
        update();
        loaded = true;
      });
    });
    return () => {
      gone = true;
      stop();
    };
  });
  return {
    get rows() {
      return rows;
    },
    get loaded() {
      return loaded;
    }
  };
}

// what a list in the main area can show
export type List = 'inbox' | 'trash' | 'archive' | FolderId;

export const dayEntries = (oday: () => number) => live<Entry>(() => dayQuery(oday()));
export const overdueEntries = (today: () => number) => live<Entry>(() => overdueQuery(today()));
export const listEntries = (list: () => List) =>
  live<Entry>(() => {
    const current = list();
    if (current === 'inbox') return inboxQuery;
    if (current === 'trash') return trashQuery;
    if (current === 'archive') return archiveQuery;
    return folderQuery(current);
  });
export const folders = () => live<Folder>(() => foldersQuery);

// the lists in the folder bar's order, for sliding from one to the next (around the ends)
export function listOrder() {
  const all = folders();
  const lists = $derived<List[]>(['inbox', ...all.rows.map((folder) => folder.id), 'archive', 'trash']);
  return (list: List, delta: number) => {
    const index = Math.max(lists.indexOf(list), 0);
    return lists[(index + delta + lists.length * 2) % lists.length];
  };
}

// how many entries each list holds: inbox, archive, trash and each folder (by its id)
export function listCounts() {
  type Place = {
    start: number | null;
    status: string;
    folder: string | null;
    archived: number | null;
    isDeleted: unknown;
  };
  const places = live<Place>(() => placesQuery);
  const counts = $derived.by(() => {
    const counts: Record<string, number> = { inbox: 0, archive: 0, trash: 0 };
    const add = (list: string) => (counts[list] = (counts[list] ?? 0) + 1);
    for (const entry of places.rows) {
      if (entry.isDeleted === sqliteTrue) add('trash');
      else if (entry.archived !== null) add('archive');
      else if (entry.folder !== null) add(entry.folder);
      else if (entry.start === null && (entry.status === 'open' || entry.status === 'done')) add('inbox');
    }
    return counts;
  });
  return (list: List) => counts[list] ?? 0;
}

// a day as YYYYDDD: year, then day of the year
export const ordinal = (date: Date) => {
  const first = new Date(date.getFullYear(), 0, 1);
  return date.getFullYear() * 1000 + Math.round((date.getTime() - first.getTime()) / 86_400_000) + 1;
};

/**
 * a new open entry: in the inbox without a day, or on that day; time is the
 * fraction of a fixed 24-hour day (TTTT 0000 means the whole day)
 */
export const TITLE = 1000; // characters in an entry's title

// a new entry; tells whether it was saved
export async function add(title: string, on?: Date, time = 0, list?: List) {
  const valid = NonEmptyTrimmedString1000.fromUnknown(title.trim());
  if (!valid.ok) return false;
  const db = await evolu;
  // on a day: at that time (entries at the same time stay in the order they were added)
  const start = on ? (ordinal(on) * 10_000 + Math.round(time * 10_000)) * 10_000 : null;
  // in a list: the folder, the archive or the trash shown (the inbox needs nothing)
  const folder = list && list !== 'inbox' && list !== 'archive' && list !== 'trash' ? list : null;
  const archived = list === 'archive' ? NonNegativeInt.orThrow(moment(new Date())) : null;
  const { id } = db.insert('agenda', {
    title: valid.value,
    status: 'open',
    start: start === null ? null : NonNegativeInt.orThrow(start),
    folder,
    archived
  });
  if (list === 'trash') db.update('agenda', { id, isDeleted: sqliteTrue });
  return true;
}

// open → done; done or canceled → open
export async function toggleDone(entry: Entry) {
  (await evolu).update('agenda', {
    id: entry.id,
    status: entry.status === 'open' ? 'done' : 'open'
  });
}

// done ↔ canceled
export async function toggleCanceled(entry: Entry) {
  (await evolu).update('agenda', {
    id: entry.id,
    status: entry.status === 'canceled' ? 'done' : 'canceled'
  });
}

// the moment as YYYYDDDTTTTT (TTTTT: the % of the day, one more digit than in start: under a second)
function moment(date: Date) {
  const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const ttttt = Math.min(Math.floor(((date.getTime() - midnight.getTime()) / 86_400_000) * 100_000), 99_999);
  return ordinal(date) * 100_000 + ttttt;
}

// into the archive (when it's archived), or back out of it
export async function toggleArchived(entry: Entry) {
  const archived = entry.archived === null ? NonNegativeInt.orThrow(moment(new Date())) : null;
  (await evolu).update('agenda', { id: entry.id, archived });
}

// into a folder, or out of any (keeping its day, if it has one)
export async function moveToFolder(entry: Entry, folder: FolderId | null) {
  (await evolu).update('agenda', { id: entry.id, folder });
}

// off its day, back to the inbox (or to its folder's list, if it has one)
export async function unschedule(entry: Entry) {
  (await evolu).update('agenda', { id: entry.id, start: null, end: null });
}

// onto another day, keeping its time and position (an entry without a day lands on the whole day)
export async function moveTo(entry: Entry, on: Date) {
  const oday = ordinal(on);
  const start = oday * 100_000_000 + ((entry.start ?? 0) % 100_000_000);
  const end = entry.end === null ? null : oday * 10_000 + (entry.end % 10_000);
  (await evolu).update('agenda', {
    id: entry.id,
    start: NonNegativeInt.orThrow(start),
    end: end === null ? null : NonNegativeInt.orThrow(end)
  });
}

// to the trash
export async function remove(entry: Entry) {
  (await evolu).update('agenda', { id: entry.id, isDeleted: sqliteTrue });
}

// out of the trash
export async function untrash(entry: Entry) {
  (await evolu).update('agenda', { id: entry.id, isDeleted: sqliteFalse });
}

// deleted forever: Evolu never forgets a row, so its content is wiped and it leaves the trash
export async function shred(entries: readonly Entry[]) {
  const db = await evolu;
  const shredded = NonNegativeInt.orThrow(moment(new Date()));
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
    });
  }
}

// a new task folder, after the others; gives its id
export async function addFolder(name: string) {
  const valid = NonEmptyTrimmedString100.fromUnknown(name.trim());
  if (!valid.ok) return null;
  const db = await evolu;
  const order = Int.orThrow((await db.loadQuery(foldersQuery)).length);
  return db.insert('folder', { name: valid.value, type: 'folder', order }).id;
}

// a folder's new name
export async function renameFolder(id: FolderId, name: string) {
  const valid = NonEmptyTrimmedString100.fromUnknown(name.trim());
  if (valid.ok) (await evolu).update('folder', { id, name: valid.value });
}

// a folder goes; its entries (archived and trashed too) go back to the inbox
export async function removeFolder(id: FolderId) {
  const db = await evolu;
  for (const entry of await db.loadQuery(placesQuery)) {
    if (entry.folder === id) db.update('agenda', { id: entry.id, folder: null });
  }
  db.update('folder', { id, isDeleted: sqliteTrue });
}
