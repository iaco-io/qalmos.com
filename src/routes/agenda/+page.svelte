<script lang="ts">
  import Loading from '#lib/components/Loading.svelte'
  import { getContext } from 'svelte'
  import { on } from 'svelte/events'
  import { ClockAlert, Inbox, Plus, Search, SearchX, Shredder, Trash2 } from '@lucide/svelte'
  import EntryRow, { type Question } from '#lib/components/EntryRow.svelte'
  import EntryPopups from '#lib/components/EntryPopups.svelte'
  import SearchBar from '#lib/components/SearchBar.svelte'
  import SortButton from '#lib/components/SortButton.svelte'
  import { Reorder } from '#lib/reorder.svelte.ts'
  import { sameTime, sortBy, sortDay, sortList, sorts, type Sort } from '#lib/sorting.svelte.ts'
  import {
    count,
    dayEntries,
    folders,
    listEntries,
    listOrder,
    overdueEntries,
    problem,
    reorderByTime,
    reorderDay,
    reorderList,
    searchEntries,
    sortFolder,
    toggleArchived,
    trash,
    type Entry,
    type FolderId
  } from '#lib/data.svelte.ts'
  import { day, search, SEARCH_FROM, view } from '#lib/ui.svelte.ts'
  import { addDays, sameDay } from '#lib/dates.ts'

  // the day shown: the selected one, or a neighbour while the days slide
  const shift = getContext<number | undefined>('day-shift') ?? 0
  const shown = $derived(addDays(day.selected, shift))
  const forDay = dayEntries(() => shown)
  // a list (inbox, a folder…), or its neighbour while the lists slide
  const nextList = listOrder()
  const forList = listEntries(
    () => (view.list ? nextList(view.list, shift) : 'inbox'),
    () => day.today
  )
  // open entries left on earlier days: a button on today shows them in its place
  const overdue = overdueEntries(() => day.today)
  const showOverdue = $derived(!view.list && view.overdue && sameDay(shown, day.today))
  // none left: back to today's list
  $effect(() => {
    if (shift === 0 && view.overdue && overdue.loaded && !overdue.rows.length) view.overdue = false
  })
  // a search (3 characters or more) shows what it finds, in any list, in place of the rest
  const term = $derived(search.text.trim())
  const searching = $derived(shift === 0 && search.open && term.length >= SEARCH_FROM)
  // found 200 at a time: one more is asked for, to know whether there are more to show
  const PAGE = 200
  let limit = $state(PAGE)
  $effect(() => {
    void term
    limit = PAGE
  })
  const found = searchEntries(() => (searching ? { text: term, limit: limit + 1 } : null))
  const more = $derived(searching && found.rows.length > limit)
  // a day, or a list, sorted as picked for its kind; moved by hand with a long press: anywhere in their own
  // order (custom), among the same time by time (not by title; not in the trash or the archive, nor while the
  // days or lists slide)
  // (a folder keeps its own, in the database; a day, or the inbox, trash or archive, one each on this device)
  const taskFolders = folders()
  const folder = $derived(taskFolders.rows.find((one) => one.id === view.list))
  // (the future: always by day and time)
  const sort: Sort = $derived(
    folder ? (folder.sort ?? 'custom') : view.list === 'future' ? 'time' : view.list ? sorts.list : sorts.day
  )
  const pickSort = (picked: Sort) =>
    folder ? sortFolder(folder.id as FolderId, picked) : sortBy(view.list ? 'list' : 'day', picked)
  const sorted = $derived(view.list ? sortList(forList.rows, sort) : sortDay(forDay.rows, sort))
  const moving = new Reorder(
    () => sorted,
    (rows) => (sort === 'time' ? reorderByTime(rows) : view.list ? reorderList(rows) : reorderDay(rows)),
    {
      enabled: () =>
        shift === 0 &&
        !searching &&
        !showOverdue &&
        view.list !== 'future' &&
        view.list !== 'trash' &&
        view.list !== 'archive' &&
        sort !== 'title',
      together: (a, b) => sort !== 'time' || sameTime(a, b),
      toss: (row, where) => (where === 'trash' ? trash(row) : toggleArchived(row))
    }
  )
  const entries = $derived(searching ? found.rows.slice(0, limit) : showOverdue ? overdue.rows : moving.rows)

  // the empty state waits for the data (or a second, if the database is slow), so it doesn't flash by
  let waited = $state(false)
  $effect(() => {
    const timer = setTimeout(() => (waited = true), 1000)
    return () => clearTimeout(timer)
  })
  // the list shown, its query still running (the first time, or a new search or day): a turning circle
  const loading = $derived(
    searching ? found.pending : view.list ? forList.pending : showOverdue ? overdue.pending : forDay.pending
  )
  const ready = $derived(
    waited || (searching ? found.loaded : view.list ? forList.loaded : showOverdue ? overdue.loaded : forDay.loaded)
  )

  // the entry whose buttons are shown (one at a time); a tap anywhere else closes them
  let opened = $state<string | null>(null)
  $effect(() => {
    if (!opened) return
    return on(document, 'pointerdown', (event) => {
      if (!(event.target as Element).closest(`[data-id="${opened}"]`)) opened = null
    })
  })

  // a question about an entry (or all of them), shown in a dialog
  let asking = $state<{ what: Question; entry?: Entry } | null>(null)

  // the sliding days would carry a fixed element along: it goes up to the app itself
  function outOfTheSlide(node: HTMLElement) {
    node.closest('.app')?.append(node)
    return () => node.remove()
  }
</script>

{#if problem.message}
  <p class="problem" role="alert">{problem.message}</p>
{/if}

<ul class="entries" data-empty-space {@attach moving.attach}>
  {#if shift === 0}<SearchBar />{/if}
  {#if !searching && !view.list && sameDay(shown, day.today) && (overdue.rows.length || view.overdue)}
    <li class="overdue-row">
      <button
        type="button"
        class="pill overdue"
        class:on={view.overdue}
        aria-label={view.overdue ? 'back to today' : 'show overdue entries'}
        aria-pressed={view.overdue}
        onclick={() => (view.overdue = !view.overdue)}
      >
        <ClockAlert size={18} strokeWidth={1.75} />{overdue.rows.length}
      </button>
    </li>
  {/if}
  {#if loading}<li><Loading /></li>{/if}
  {#each entries as entry (entry.id)}
    <EntryRow
      {entry}
      bind:opened
      trash={view.list === 'trash'}
      withDay={showOverdue || view.list === 'future'}
      onask={(what) => (asking = { what, entry })}
    />
  {:else}
    <li class="empty" class:ready={ready && !loading}>
      {#if searching}
        <SearchX size={22} strokeWidth={1.5} aria-label="nothing found" />
      {:else if count('inbox') > 0}
        <!-- nothing here, but the inbox waits -->
        <button type="button" class="pill to-inbox" aria-label="open the inbox" onclick={() => (view.list = 'inbox')}>
          <Inbox size={18} strokeWidth={1.5} />{count('inbox')}
        </button>
      {:else}
        <span class="calm">(ᵔ🐽ᵔ)ฅ</span>
      {/if}
    </li>
  {/each}
  <!-- how it's sorted (a day, or a list: not a search, the overdue ones, nor the future, always by date) -->
  {#if !searching && !showOverdue && view.list !== 'future' && entries.length > 1}
    <li class="sort-row"><SortButton {sort} onpick={pickSort} /></li>
  {/if}
  {#if more}
    <li class="more-row">
      <button type="button" class="pill more" onclick={() => (limit += PAGE)}>
        <Search size={16} strokeWidth={1.75} /><Plus size={14} strokeWidth={2} />more results
      </button>
    </li>
  {/if}
</ul>

{#if (view.list === 'trash' || view.list === 'archive') && entries.length}
  {@const trash = view.list === 'trash'}
  <button
    type="button"
    class="all"
    {@attach outOfTheSlide}
    aria-label={trash ? 'delete all forever' : 'send all to trash'}
    onclick={() => (asking = { what: trash ? 'shred all' : 'delete all' })}
  >
    {#if trash}<Shredder size={22} />{:else}<Trash2 size={22} />{/if}
  </button>
{/if}

<EntryPopups bind:asking {entries} />

<style>
  .entries {
    align-self: start;
    display: grid;
    gap: var(--space-1);
    width: 100%;
    max-width: 40rem;
    margin: 0;
    padding: 0; /* rows keep their own swipes, so they can reach the page's side margin */
    list-style: none;
  }

  /* in the archive: all to the trash; in the trash: all deleted forever */
  .all {
    position: fixed;
    right: var(--space-3);
    bottom: calc(var(--overlap) + var(--space-3));
    z-index: 2;
    display: grid;
    place-items: center;
    width: 3.25rem;
    height: 3.25rem;
    border: none;
    border-radius: 50%;
    background: color-mix(in srgb, var(--red) var(--ink), black);
    color: var(--surface);
    box-shadow: 0 4px 16px color-mix(in srgb, var(--text) 18%, transparent);
    cursor: pointer;
  }

  .all:active {
    filter: brightness(0.9);
  }

  .problem {
    align-self: start;
    max-width: 40rem;
    margin: 0 var(--space-3) var(--space-2);
    padding: var(--space-2) var(--space-3);
    border-radius: 0.75rem;
    background: color-mix(in srgb, #c0392b 12%, transparent);
    color: var(--text);
    font-size: 0.8rem;
    overflow-wrap: anywhere;
  }

  /* on today: how many open entries were left on earlier days (a toggle to show them) */
  .overdue-row {
    justify-self: center;
    padding-bottom: var(--space-1);
  }

  .overdue {
    --pill: var(--purple);
  }

  /* shown: the button turns solid */
  .overdue.on,
  .overdue.on:hover {
    background: color-mix(in srgb, var(--purple) var(--ink), black);
    color: var(--surface);
  }

  /* a search found more than shown: the next ones */
  .sort-row {
    justify-self: center;
  }

  .more-row {
    justify-self: center;
    padding-top: var(--space-2);
  }

  .more {
    --pill: var(--text-muted);
    gap: 0.25rem;
    color: var(--text-muted);
    font-size: 0.85rem;
  }

  .empty {
    justify-self: center;
    visibility: hidden;
    padding: var(--space-3);
    color: var(--text-muted);
  }

  .empty.ready {
    visibility: visible;
  }

  .to-inbox {
    --pill: var(--blue);
  }

  .calm {
    font-size: 1.25rem;
    white-space: nowrap;
  }
</style>
