<script lang="ts">
  import {
    BellRing,
    Plus,
    X,
    Check,
    Folder,
    FolderInput,
    FolderX,
    Inbox,
    Notebook,
    Shredder,
    Trash2,
    Undo,
    Undo2
  } from '@lucide/svelte'
  import NotebookX from '#lib/icons/NotebookX.svelte'
  import Popup from './Popup.svelte'
  import Calendar from './Calendar.svelte'
  import TimePicker from './TimePicker.svelte'
  import { type Question } from './EntryRow.svelte'
  import { day } from '#lib/ui.svelte.ts'
  import RemindPicker from './RemindPicker.svelte'
  import { reminderLabel } from '#lib/entries.ts'
  import {
    dayOf,
    timeOf,
    folders,
    notebooks,
    moveTo,
    moveToFolder,
    trash,
    shred,
    unschedule,
    reminders,
    addReminder,
    REMINDERS,
    removeReminder,
    type Entry,
    type FolderId
  } from '#lib/data.svelte.ts'

  // the dialog a question about an entry (or about all the entries shown) opens: delete it?
  // which folder? which day?
  let {
    asking = $bindable(),
    entries
  }: {
    asking: { what: Question; entry?: Entry } | null
    entries: readonly Entry[] // the ones shown, for the questions about all of them
  } = $props()

  // the folders (or notebooks: a selector on top switches) an entry can move into, and the one picked
  // (confirmed with ✓); it starts on the kind the entry is in
  const all = folders()
  const books = notebooks()
  // the entry asked about is a note (in a notebook)
  const isNote = $derived(books.rows.some((book) => book.id === asking?.entry?.folder))
  let picked = $derived<FolderId | null>(asking?.entry?.folder ?? null)
  let kind = $derived<'folders' | 'notebooks'>(
    books.rows.some((book) => book.id === asking?.entry?.folder) ? 'notebooks' : 'folders'
  )
  const shown = $derived(kind === 'folders' ? all.rows : books.rows)

  // the day picked, confirmed with its check button (it starts on the entry's own day, or today without one)
  let chosen = $derived((asking?.entry && dayOf(asking.entry)) || day.today)
  // and its time, in minutes (0: the whole day)
  let clock = $derived(asking?.entry ? Math.round((timeOf(asking.entry) ?? 0) * 1440) : 0)

  // its reminders (a tap on one takes it away), and the one on the wheels, added with + (15 min, to start)
  const reminding = reminders(() => (asking?.what === 'remind' ? asking.entry?.id : null))
  let remind = $state(104)
  // (none twice, and no more than REMINDERS)
  const had = $derived(
    reminding.rows.length >= REMINDERS || reminding.rows.some((reminder) => reminder.before === remind)
  )

  function answer(action?: (entry: Entry) => unknown) {
    if (asking?.entry && action) action(asking.entry)
    asking = null
  }

  // a list too long to show whole fades out at both edges (and gets room to scroll its ends clear)
  // (measured once the popup is shown and laid out, and again if its size changes)
  function fadeEdges(list: HTMLElement) {
    const observer = new ResizeObserver(() => {
      if (!list.classList.contains('scrolls'))
        list.classList.toggle('scrolls', list.scrollHeight > list.clientHeight + 1)
    })
    observer.observe(list)
    return () => observer.disconnect()
  }
</script>

<Popup open={asking !== null} onclose={() => (asking = null)}>
  {#if asking?.what === 'delete' || asking?.what === 'delete all' || asking?.what === 'shred' || asking?.what === 'shred all'}
    {@const forever = asking.what.startsWith('shred')}
    <p>
      {{
        delete: 'delete?',
        'delete all': 'send all to trash?',
        shred: 'delete forever?',
        'shred all': 'delete all forever?'
      }[asking.what]}
    </p>
    {#if asking.entry}<p class="named">{asking.entry.title}</p>{/if}
    <div class="answers">
      <button type="button" class="no" aria-label="back" onclick={() => answer()}><Undo2 size={20} /></button>
      <button
        type="button"
        class="yes"
        aria-label={forever ? 'delete forever' : 'delete'}
        onclick={() => {
          if (asking?.what === 'shred all') shred(entries)
          else if (asking?.what === 'delete all') entries.forEach(trash)
          else answer(forever ? (entry) => shred([entry]) : trash)
          asking = null
        }}
      >
        {#if forever}<Shredder size={20} />{:else}<Trash2 size={20} />{/if}
      </button>
    </div>
  {:else if asking?.what === 'folder'}
    <p class="icon" aria-label="move to a folder"><FolderInput size={24} strokeWidth={1.5} /></p>
    {#if asking.entry}<p class="named">{asking.entry.title}</p>{/if}
    <div class="kinds" role="tablist">
      {#each [['folders', Folder], ['notebooks', Notebook]] as const as [name, Icon] (name)}
        <button type="button" role="tab" aria-selected={kind === name} onclick={() => (kind = name)}>
          <Icon size={16} strokeWidth={1.75} aria-hidden="true" />{name}
        </button>
      {/each}
    </div>
    {#if shown.length}
      <ul class="folders" {@attach fadeEdges}>
        {#each shown as folder (folder.id)}
          <li>
            <button
              type="button"
              class:current={folder.id === picked}
              aria-pressed={folder.id === picked}
              onclick={() => (picked = folder.id)}
            >
              <span class="name">{folder.name}</span>
            </button>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="named">no {kind} yet</p>
    {/if}
    <div class="answers">
      <button type="button" class="no" aria-label="back" onclick={() => answer()}><Undo2 size={20} /></button>
      {#if asking.entry?.folder}
        <button
          type="button"
          class="out-of-folder"
          aria-label={isNote ? 'out of its notebook' : 'out of its folder'}
          onclick={() => answer((entry) => moveToFolder(entry, null))}
        >
          {#if isNote}<NotebookX size={20} />{:else}<FolderX size={20} />{/if}
        </button>
      {/if}
      <button
        type="button"
        class="ok"
        aria-label="move to that folder"
        onclick={() => answer((entry) => picked && picked !== entry.folder && moveToFolder(entry, picked))}
      >
        <Check size={20} />
      </button>
    </div>
  {:else if asking?.what === 'remind'}
    <p class="icon" aria-label="reminder, before its start"><BellRing size={24} strokeWidth={1.5} /></p>
    {#if asking.entry}<p class="named">{asking.entry.title}</p>{/if}
    {#if reminding.rows.length}
      <ul class="reminders" aria-label="reminders">
        {#each reminding.rows as reminder (reminder.id)}
          <li>
            <button
              type="button"
              aria-label="remove the reminder {reminderLabel(reminder.before ?? 0)} before"
              onclick={() => removeReminder(reminder.id)}
            >
              {reminderLabel(reminder.before ?? 0)}
              <X size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          </li>
        {/each}
      </ul>
    {/if}
    <div class="pick-remind"><RemindPicker bind:remind /></div>
    <div class="answers">
      <button type="button" class="no" aria-label="back" onclick={() => answer()}><Undo2 size={20} /></button>
      <button
        type="button"
        class="ok"
        aria-label="add the reminder"
        disabled={had}
        onclick={() => asking?.entry && addReminder(asking.entry.id, remind, reminding.rows)}
      >
        <Plus size={20} />
      </button>
    </div>
  {:else if asking?.what === 'date'}
    <div class="pick-day">
      <Calendar selected={chosen} tap edges onpick={(date) => (chosen = date)} />
    </div>
    <div class="pick-time"><TimePicker bind:minutes={clock} /></div>
    <div class="answers">
      <button type="button" class="no" aria-label="back" onclick={() => answer()}><Undo2 size={20} /></button>
      {#if asking.entry?.start !== null}
        <!-- no day: back to its folder (or notebook, for a note), if it has one, or else to the inbox -->
        {#if asking.entry?.folder}
          <button
            type="button"
            class="to-inbox-answer to-folder"
            aria-label={isNote ? 'back to its notebook' : 'back to its folder'}
            onclick={() => answer(unschedule)}
          >
            {#if isNote}<Notebook size={20} strokeWidth={1.5} />{:else}<Folder size={20} strokeWidth={1.5} />{/if}<Undo
              size={16}
            />
          </button>
        {:else}
          <button
            type="button"
            class="to-inbox-answer"
            aria-label="back to the inbox"
            onclick={() => answer(unschedule)}
          >
            <Inbox size={20} strokeWidth={1.5} /><Undo size={16} />
          </button>
        {/if}
      {/if}
      <button
        type="button"
        class="ok"
        aria-label="move to that day and time"
        onclick={() => answer((entry) => moveTo(entry, chosen, clock / 1440))}
      >
        <Check size={20} />
      </button>
    </div>
    <!-- the folder it goes back to -->
    {#if asking.entry?.folder}
      <p class="folder-name">{all.rows.find((folder) => folder.id === asking?.entry?.folder)?.name}</p>
    {/if}
  {/if}
</Popup>

<style>
  /* in the day picker: no day at all, back to the inbox */
  .answers .to-inbox-answer {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.2rem;
    background: color-mix(in srgb, var(--blue) 18%, var(--surface));
    color: color-mix(in srgb, var(--blue) var(--ink), black);
  }

  /* or back to its folder: a light green */
  .answers .to-folder {
    background: color-mix(in srgb, var(--green) 18%, var(--surface));
    color: color-mix(in srgb, var(--green) var(--ink), black);
  }

  .icon {
    color: var(--text-muted);
  }

  /* folders or notebooks: two tabs side by side, the one shown filled */
  .kinds {
    display: flex;
    gap: 2px;
    width: 14rem;
    margin: 0 auto var(--space-2);
    padding: 2px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--text-muted) 10%, transparent);
  }

  .kinds button {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    padding: var(--space-1) 0;
    border: none;
    border-radius: 999px;
    background: none;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.85rem;
    cursor: pointer;
  }

  .kinds button[aria-selected='true'] {
    background: color-mix(in srgb, var(--text) 16%, transparent);
    color: var(--text);
  }

  .kinds button:not([aria-selected='true']):active {
    background: color-mix(in srgb, var(--accent) 18%, transparent);
  }

  /* the folders to move into: one line each */
  .folders {
    display: grid;
    grid-template-columns: minmax(0, 1fr); /* as wide as the list, whatever the names */
    gap: var(--space-1);
    width: 14rem;
    max-height: 50vh;
    margin: 0 auto var(--space-3);
    padding: 0;
    overflow-y: auto;
    list-style: none;
  }

  /* too long: both edges always fade, and the list has as much room at its ends,
     so the first and last folders can scroll out from under the fade */
  .folders:global(.scrolls) {
    padding: 2rem 0;
    mask-image: linear-gradient(to bottom, transparent, black 2rem, black calc(100% - 2rem), transparent);
  }

  /* the reminders it has: small pills, a tap takes one away */
  .reminders {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--space-1);
    max-width: 16rem;
    margin: 0 auto var(--space-3);
    padding: 0;
    list-style: none;
  }

  .reminders button {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.3rem 0.5rem 0.3rem 0.75rem;
    border: none;
    border-radius: 999px;
    background: color-mix(in srgb, var(--accent) 18%, transparent);
    color: var(--text);
    font: inherit;
    font-size: 0.9rem;
    cursor: pointer;
  }

  .reminders button :global(svg) {
    color: var(--text-muted);
  }

  .pick-remind {
    margin-bottom: var(--space-3); /* room before the answers */
  }

  .folders button {
    width: 100%;
    padding: var(--space-2) var(--space-3);
    border: none;
    border-radius: 999px;
    background: color-mix(in srgb, var(--text-muted) 10%, transparent);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }

  /* a name too long for its button ends in … (on a span: safari won't do it on a button itself) */
  .folders .name {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .folders button.current {
    background: var(--forest);
    color: var(--on-forest);
  }

  .folders button:not(.current):active {
    background: color-mix(in srgb, var(--accent) 24%, transparent);
  }

  @media (hover: hover) and (pointer: fine) {
    .folders button:not(.current):hover {
      background: color-mix(in srgb, var(--accent) 24%, transparent);
    }
  }

  .answers .out-of-folder {
    background: color-mix(in srgb, var(--purple) 18%, var(--surface));
    color: color-mix(in srgb, var(--purple) var(--ink), black);
  }

  .folder-name {
    margin: var(--space-1) 0 calc(-1 * var(--space-1));
    line-height: 1.2;
    color: var(--text-muted);
    font-size: 0.85rem;
    text-align: center;
  }

  .pick-time {
    margin-bottom: var(--space-3); /* room before the answers */
  }

  .pick-day {
    --scale: 1.7;
    display: flex;
    justify-content: center;
  }
</style>
