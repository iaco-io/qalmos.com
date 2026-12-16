<script lang="ts">
  import { getContext } from 'svelte'
  import { on } from 'svelte/events'
  import { ClockAlert, Inbox, Plus, Search, SearchX, Shredder, Trash2 } from '@lucide/svelte'
  import EntryRow, { type Question } from '#lib/components/EntryRow.svelte'
  import EntryPopups from '#lib/components/EntryPopups.svelte'
  import SearchBar from '#lib/components/SearchBar.svelte'
  import {
    count,
    dayEntries,
    listEntries,
    listOrder,
    overdueEntries,
    problem,
    searchEntries,
    type Entry
  } from '#lib/data.svelte.ts'
  import { day, search, SEARCH_FROM, view } from '#lib/selected.svelte.ts'
  import { addDays, sameDay } from '#lib/dates.ts'

  // the day shown: the selected one, or a neighbour while the days slide
  const shift = getContext<number | undefined>('day-shift') ?? 0
  const shown = $derived(addDays(day.selected, shift))
  const forDay = dayEntries(() => shown)
  // a list (inbox, a folder…), or its neighbour while the lists slide
  const nextList = listOrder()
  const forList = listEntries(() => (view.list ? nextList(view.list, shift) : 'inbox'))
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
  const entries = $derived(
    searching ? found.rows.slice(0, limit) : view.list ? forList.rows : showOverdue ? overdue.rows : forDay.rows
  )

  // the empty state waits for the data (or a second, if the database is slow), so it doesn't flash by
  let waited = $state(false)
  $effect(() => {
    const timer = setTimeout(() => (waited = true), 1000)
    return () => clearTimeout(timer)
  })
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

<ul class="entries" data-empty-space>
  {#if shift === 0}<SearchBar />{/if}
  {#if !searching && !view.list && sameDay(shown, day.today) && (overdue.rows.length || view.overdue)}
    <li class="overdue-row">
      <button
        type="button"
        class="overdue"
        class:on={view.overdue}
        aria-label={view.overdue ? 'back to today' : 'show overdue entries'}
        aria-pressed={view.overdue}
        onclick={() => (view.overdue = !view.overdue)}
      >
        <ClockAlert size={18} strokeWidth={1.75} />{overdue.rows.length}
      </button>
    </li>
  {/if}
  {#each entries as entry (entry.id)}
    <EntryRow
      {entry}
      bind:opened
      trash={view.list === 'trash'}
      withDay={showOverdue}
      onask={(what) => (asking = { what, entry })}
    />
  {:else}
    <li class="empty" class:ready>
      {#if searching}
        <SearchX size={22} strokeWidth={1.5} aria-label="nothing found" />
      {:else if count('inbox') > 0}
        <!-- nothing here, but the inbox waits -->
        <button type="button" class="to-inbox" aria-label="open the inbox" onclick={() => (view.list = 'inbox')}>
          <Inbox size={18} strokeWidth={1.5} />{count('inbox')}
        </button>
      {:else}
        <span class="calm">(ᵔ🐽ᵔ)ฅ</span>
      {/if}
    </li>
  {/each}
  {#if more}
    <li class="more-row">
      <button type="button" class="more" onclick={() => (limit += PAGE)}>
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
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: var(--space-2) var(--space-3);
    border: none;
    border-radius: 999px;
    background: color-mix(in srgb, var(--purple) 14%, transparent);
    color: color-mix(in srgb, var(--purple) var(--ink), black);
    font: inherit;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
  }

  .overdue:active {
    background: color-mix(in srgb, var(--purple) 24%, transparent);
  }

  .overdue.on {
    background: color-mix(in srgb, var(--purple) var(--ink), black);
    color: var(--surface);
  }

  @media (hover: hover) and (pointer: fine) {
    .overdue:not(.on):hover {
      background: color-mix(in srgb, var(--purple) 24%, transparent);
    }
  }

  /* a search found more than shown: the next ones */
  .more-row {
    justify-self: center;
    padding-top: var(--space-2);
  }

  .more {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    padding: var(--space-2) var(--space-3);
    border: none;
    border-radius: 999px;
    background: color-mix(in srgb, var(--text-muted) 10%, transparent);
    color: var(--text-muted);
    font: inherit;
    font-size: 0.85rem;
    cursor: pointer;
  }

  .more:active {
    background: color-mix(in srgb, var(--accent) 24%, transparent);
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
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: var(--space-2) var(--space-3);
    border: none;
    border-radius: 999px;
    background: color-mix(in srgb, var(--blue) 14%, transparent);
    color: color-mix(in srgb, var(--blue) var(--ink), black);
    font: inherit;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
  }

  .to-inbox:active {
    background: color-mix(in srgb, var(--blue) 24%, transparent);
  }

  @media (hover: hover) and (pointer: fine) {
    .to-inbox:hover {
      background: color-mix(in srgb, var(--blue) 24%, transparent);
    }
  }

  .calm {
    font-size: 1.25rem;
    white-space: nowrap;
  }
</style>
