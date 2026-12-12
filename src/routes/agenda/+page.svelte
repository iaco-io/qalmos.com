<script lang="ts">
  import { getContext } from 'svelte';
  import { on } from 'svelte/events';
  import { hold } from '#lib/hold.ts';
  import { Archive, ArchiveRestore, CalendarDays, Check, ClockAlert, FolderInput, FolderX, Inbox, Undo, Sun, Trash2, Shredder, TrashOff, Undo2, Wind, X } from '@lucide/svelte';
  import Tomorrow from '#lib/icons/Tomorrow.svelte';
  import Ask from '#lib/components/Ask.svelte';
  import Calendar from '#lib/components/Calendar.svelte';
  import {
    dayEntries,
    inbox,
    listEntries,
    listOrder,
    moveTo,
    moveToFolder,
    folders,
    overdueEntries,
    ordinal,
    problem,
    remove,
    shred,
    toggleArchived,
    unschedule,
    untrash,
    toggleCanceled,
    toggleDone,
    type Entry,
    type FolderId
  } from '#lib/data.svelte.ts';
  import { day, sameDay, view } from '#lib/selected.svelte.ts';

  // the day shown: the selected one, or a neighbour while the days slide
  const shift = getContext<number | undefined>('day-shift') ?? 0;
  const shown = $derived(
    new Date(day.selected.getFullYear(), day.selected.getMonth(), day.selected.getDate() + shift)
  );
  const forDay = dayEntries(() => ordinal(shown));
  // a list (inbox, a folder…), or its neighbour while the lists slide
  const nextList = listOrder();
  const forList = listEntries(() => (view.list ? nextList(view.list, shift) : 'inbox'));
  // open entries left on earlier days: a button on today shows them in its place
  const overdue = overdueEntries(() => ordinal(day.today));
  const showOverdue = $derived(!view.list && view.overdue && sameDay(shown, day.today));
  // none left: back to today's list
  $effect(() => {
    if (shift === 0 && view.overdue && overdue.loaded && !overdue.rows.length) view.overdue = false;
  });
  const entries = $derived(view.list ? forList.rows : showOverdue ? overdue.rows : forDay.rows);

  // the empty state waits for the data (or a second, if the database is slow), so it doesn't flash by
  let waited = $state(false);
  $effect(() => {
    const timer = setTimeout(() => (waited = true), 1000);
    return () => clearTimeout(timer);
  });
  const ready = $derived(waited || (view.list ? forList.loaded : showOverdue ? overdue.loaded : forDay.loaded));

  // the time inside start (YYYYDDDTTTTPPPP) as hh:mm, or empty for the whole day
  function time(entry: Entry) {
    if (entry.start === null) return '';
    const tttt = Math.floor(entry.start / 10_000) % 10_000;
    if (tttt === 0) return '';
    const minutes = Math.round((tttt / 10_000) * 1440);
    const two = (n: number) => String(n).padStart(2, '0');
    return `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
  }

  // the day inside start, short ("10 dec"; with the year when it's another one)
  function date(entry: Entry) {
    if (entry.start === null) return '';
    const oday = Math.floor(entry.start / 100_000_000);
    const on = new Date(Math.floor(oday / 1000), 0, oday % 1000);
    const year = on.getFullYear() === day.today.getFullYear() ? undefined : 'numeric';
    return on.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year }).toLowerCase();
  }

  const QUIET = 150; // ms without trackpad movement that end a two-finger swipe
  const SLOP = 10; // px before a move counts as a swipe (or a scroll)
  const ENOUGH = 50; // px of swipe to the right that toggle the entry on release
  const TOGGLE = 50; // px of swipe to the left that open the buttons (and to the right that close them)
  const ACTIONS = 3 * 68; // px of the buttons a swipe to the left reveals

  // the entry being swiped, and where it is (right: towards done; left: showing the buttons)
  let swipe = $state<{ entry: Entry; dx: number } | null>(null);
  // the entry whose buttons stay shown
  let opened = $state<string | null>(null);

  function swipeable(entry: Entry) {
    return (element: HTMLElement) => {
      let start: { x: number; y: number; from: number; button: boolean; left?: boolean } | null = null;
      let quiet: ReturnType<typeof setTimeout> | undefined;
      let spent = false; // a trackpad swipe ended, its momentum still arriving

      // the fingers went quiet: the swipe ends; once its momentum is quiet too, a new one can start
      const quieted = () => {
        if (spent) return void (spent = false);
        finish();
        spent = true;
        quiet = setTimeout(quieted, QUIET);
      };

      const finish = () => {
        if (swipe) {
          if (swipe.dx >= ENOUGH) toggleDone(entry);
          // 50px towards the other side opens (or closes) the buttons
          opened = swipe.dx < (opened === entry.id ? -ACTIONS + TOGGLE : -TOGGLE) ? entry.id : null;
        } else if (start && !start.button && opened === entry.id) opened = null; // a tap closes the buttons
        start = null;
        swipe = null;
      };

      const off = [
        on(element, 'pointerdown', (event) => {
          const button = !!(event.target as Element).closest('.actions');
          if (button && opened !== entry.id) return;
          start = { x: event.clientX, y: event.clientY, from: opened === entry.id ? -ACTIONS : 0, button };
        }),
        on(element, 'pointermove', (event) => {
          if (!start) return;
          const moved = event.clientX - start.x;
          if (!swipe) {
            if (Math.abs(event.clientY - start.y) > SLOP) return void (start = null); // a scroll
            if (Math.abs(moved) < SLOP) return;
            element.setPointerCapture(event.pointerId);
          }
          // a swipe keeps the side it started on (from the open buttons: the left) until released
          if (!swipe) start.left = start.from < 0 || moved < 0;
          const dx = Math.max(start.from + moved, -ACTIONS); // the buttons stop once fully shown
          swipe = { entry, dx: start.left ? Math.min(dx, 0) : Math.max(dx, 0) };
        }),
        on(element, 'pointerup', finish),
        on(element, 'pointercancel', () => {
          start = null;
          swipe = null;
        }),
        // two fingers on a trackpad: the same swipe, ending when the fingers go quiet
        on(element, 'wheel', (event) => {
          if (!swipe && !spent && Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return; // a scroll
          event.preventDefault();
          clearTimeout(quiet);
          quiet = setTimeout(quieted, QUIET);
          if (spent) return; // the momentum of a swipe already done
          if (!swipe) start = { x: 0, y: 0, from: opened === entry.id ? -ACTIONS : 0, button: false, left: opened === entry.id || event.deltaX > 0 };
          const dx = Math.max((swipe?.dx ?? start!.from) - event.deltaX, -ACTIONS);
          swipe = { entry, dx: start!.left ? Math.min(dx, 0) : Math.max(dx, 0) };
        }, { passive: false })
      ];
      return () => {
        clearTimeout(quiet);
        off.forEach((stop) => stop());
      };
    };
  }

  // where an entry sits now
  const offset = (entry: Entry) =>
    swipe?.entry.id === entry.id ? swipe.dx : opened === entry.id ? -ACTIONS : 0;

  // a tap anywhere else closes the buttons
  $effect(() => {
    if (!opened) return;
    return on(document, 'pointerdown', (event) => {
      if (!(event.target as Element).closest(`[data-id="${opened}"]`)) opened = null;
    });
  });

  function act(action: () => unknown) {
    opened = null;
    action();
  }

  // a question about an entry, shown in a dialog: delete it? which day?
  type Question = 'delete' | 'delete all' | 'shred' | 'shred all' | 'day' | 'folder';
  let asking = $state<{ what: Question; entry?: Entry } | null>(null);

  // a long press on a button asks instead (and its click then does nothing)
  const ask = (entry: Entry, what: Question) =>
    hold(() => {
      opened = null;
      asking = { what, entry };
      chosen = target(entry);
      picked = entry.folder;
    });


  // the sliding days would carry a fixed element along: it goes up to the app itself
  function outOfTheSlide(node: HTMLElement) {
    node.closest('.app')?.append(node);
    return () => node.remove();
  }

  // a list too long to show whole fades out at both edges (and gets room to scroll its ends clear)
  // (measured once the popup is shown and laid out, and again if its size changes)
  function fadeEdges(list: HTMLElement) {
    const observer = new ResizeObserver(() => {
      if (!list.classList.contains('scrolls')) list.classList.toggle('scrolls', list.scrollHeight > list.clientHeight + 1);
    });
    observer.observe(list);
    return () => observer.disconnect();
  }

  // the folders an entry can move into, and the one picked (confirmed with ✓)
  const all = folders();
  let picked = $state<FolderId | null>(null);

  // the day picked in the dialog, confirmed with its check button
  let chosen = $state(new Date());

  function answer(action?: (entry: Entry) => unknown) {
    if (asking?.entry && action) action(asking.entry);
    asking = null;
  }

  const tomorrow = () => new Date(day.today.getFullYear(), day.today.getMonth(), day.today.getDate() + 1);

  // where the day button sends an entry: to today, or to tomorrow when it's already today
  const isToday = (entry: Entry) =>
    entry.start !== null && Math.floor(entry.start / 100_000_000) === ordinal(day.today);
  const target = (entry: Entry) => (isToday(entry) ? tomorrow() : day.today);
</script>

{#if problem.message}
  <p class="problem" role="alert">{problem.message}</p>
{/if}

<ul class="entries" data-empty-space>
  {#if !view.list && sameDay(shown, day.today) && (overdue.rows.length || view.overdue)}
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
    <li
      class="entry"
      class:done={entry.status === 'done'}
      class:canceled={entry.status === 'canceled'}
      data-id={entry.id}
      {@attach swipeable(entry)}
    >
      <span
        class="fill"
        class:moving={swipe?.entry.id === entry.id}
        style:width="{Math.max(offset(entry), 0)}px"
        style:opacity={Math.min(Math.max(offset(entry), 0) / ENOUGH, 1)}
      >
        <span
          class="mark"
          class:enough={offset(entry) >= ENOUGH}
          style:scale={0.3 + 0.7 * Math.min(Math.max(offset(entry), 0) / ENOUGH, 1)}
        >
          {#if entry.status === 'open'}<Check size={16} />{:else}<Undo2 size={16} />{/if}
        </span>
      </span>
      <span
        class="line"
        class:moving={swipe?.entry.id === entry.id}
        style:translate="{Math.max(offset(entry), 0)}px 0"
      >
        {#if entry.status !== 'open'}
          <button
            type="button"
            class="status"
            aria-label={entry.status === 'canceled' ? 'mark done' : 'cancel'}
            onclick={() => toggleCanceled(entry)}
          >
            {#if entry.status === 'done'}<Check size={16} />{:else}<X size={16} />{/if}
          </button>
        {/if}
        {#if showOverdue}
          <span class="time when"><span>{date(entry)}</span>{#if time(entry)}<span>{time(entry)}</span>{/if}</span>
        {:else if time(entry)}<span class="time">{time(entry)}</span>{/if}
        <span class="title">{entry.title}</span>
      </span>
      <span
        class="actions"
        class:moving={swipe?.entry.id === entry.id}
        style:translate="{ACTIONS + Math.min(offset(entry), 0)}px 0"
        inert={offset(entry) >= 0}
      >
        {#if view.list === 'trash'}
          <button
            type="button"
            class="untrash"
            aria-label="out of the trash"
            {@attach ask(entry, 'shred')}
            onclick={() => act(() => untrash(entry))}
          >
            <TrashOff size={20} />
            <Shredder class="hint" size={11} strokeWidth={2} aria-hidden="true" />
          </button>
        {:else}
          <button
            type="button"
            class="archive"
            {@attach ask(entry, 'delete')}
            aria-label={entry.archived === null ? 'archive' : 'unarchive'}
            onclick={() => act(() => toggleArchived(entry))}
          >
            {#if entry.archived === null}<Archive size={20} />{:else}<ArchiveRestore size={20} />{/if}
            <Trash2 class="hint" size={11} strokeWidth={2} aria-hidden="true" />
          </button>
        {/if}
        <button
          type="button"
          class="cancel"
          aria-label={entry.status === 'canceled' ? 'reopen' : 'cancel'}
          {@attach ask(entry, 'folder')}
          onclick={() => act(() => toggleCanceled(entry))}
        >
          <Wind size={20} />
          <FolderInput class="hint" size={11} strokeWidth={2} aria-hidden="true" />
        </button>
        <button
          type="button"
          class="tomorrow"
          aria-label={isToday(entry) ? 'move to tomorrow' : 'move to today'}
          {@attach ask(entry, 'day')}
          onclick={() => act(() => moveTo(entry, target(entry)))}
        >
          {#if isToday(entry)}<Tomorrow size={20} />{:else}<Sun size={20} />{/if}
          <CalendarDays class="hint" size={11} strokeWidth={2} aria-hidden="true" />
        </button>
      </span>
    </li>
  {:else}
    <li class="empty" class:ready>
      {#if inbox.count > 0}
        <!-- nothing here, but the inbox waits -->
        <button type="button" class="to-inbox" aria-label="open the inbox" onclick={() => (view.list = 'inbox')}>
          <Inbox size={18} strokeWidth={1.5} />{inbox.count}
        </button>
      {:else}
        <span class="calm">(ᵔ🐽ᵔ)ฅ</span>
      {/if}
    </li>
  {/each}
</ul>

{#if (view.list === 'trash' || view.list === 'archive') && entries.length}
  {@const trash = view.list === 'trash'}
  <button
    type="button"
    class="all"
    {@attach outOfTheSlide}
    aria-label={trash ? 'delete all forever' : 'send all to trash'}
    onclick={() => (asking = { what: trash ? 'shred all' : 'delete all' })}>
    {#if trash}<Shredder size={22} />{:else}<Trash2 size={22} />{/if}
  </button>
{/if}

<Ask open={asking !== null} onclose={() => (asking = null)}>
  {#if asking?.what === 'delete' || asking?.what === 'delete all' || asking?.what === 'shred' || asking?.what === 'shred all'}
    {@const forever = asking.what.startsWith('shred')}
    <p>{{ delete: 'delete?', 'delete all': 'send all to trash?', shred: 'delete forever?', 'shred all': 'delete all forever?' }[asking.what]}</p>
    {#if asking.entry}<p class="named">{asking.entry.title}</p>{/if}
    <div class="answers">
      <button type="button" class="no" aria-label="back" onclick={() => answer()}><Undo2 size={20} /></button>
      <button
        type="button"
        class="yes"
        aria-label={forever ? 'delete forever' : 'delete'}
        onclick={() => {
          if (asking?.what === 'shred all') shred(entries);
          else if (asking?.what === 'delete all') entries.forEach(remove);
          else answer(forever ? (entry) => shred([entry]) : remove);
          asking = null;
        }}
      >
        {#if forever}<Shredder size={20} />{:else}<Trash2 size={20} />{/if}
      </button>
    </div>
  {:else if asking?.what === 'folder'}
    <p class="icon" aria-label="move to a folder"><FolderInput size={24} strokeWidth={1.5} /></p>
    {#if asking.entry}<p class="named">{asking.entry.title}</p>{/if}
    {#if all.rows.length}
      <ul class="folders" {@attach fadeEdges}>
        {#each all.rows as folder (folder.id)}
          <li>
            <button
              type="button"
              class:current={folder.id === picked}
              aria-pressed={folder.id === picked}
              onclick={() => (picked = folder.id)}>{folder.name}</button
            >
          </li>
        {/each}
      </ul>
    {:else}
      <p class="named">no folders yet</p>
    {/if}
    <div class="answers">
      <button type="button" class="no" aria-label="back" onclick={() => answer()}><Undo2 size={20} /></button>
      {#if asking.entry?.folder}
        <button
          type="button"
          class="out-of-folder"
          aria-label="out of its folder"
          onclick={() => answer((entry) => moveToFolder(entry, null))}><FolderX size={20} /></button
        >
      {/if}
      <button
        type="button"
        class="ok"
        aria-label="move to that folder"
        onclick={() => answer((entry) => picked && picked !== entry.folder && moveToFolder(entry, picked))}
        ><Check size={20} /></button
      >
    </div>
  {:else if asking?.what === 'day'}
    <div class="pick-day">
      <Calendar selected={chosen} tap onpick={(date) => (chosen = date)} />
    </div>
    <div class="answers">
      <button type="button" class="no" aria-label="back" onclick={() => answer()}><Undo2 size={20} /></button>
      {#if asking.entry?.start !== null}
        <button type="button" class="to-inbox-answer" aria-label="back to the inbox" onclick={() => answer(unschedule)}>
          <Inbox size={20} strokeWidth={1.5} /><Undo size={16} />
        </button>
      {/if}
      <button type="button" class="ok" aria-label="move to that day" onclick={() => answer((entry) => moveTo(entry, chosen))}
        ><Check size={20} /></button
      >
    </div>
  {/if}
</Ask>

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

  .entry {
    position: relative;
    box-shadow: 0 1px 6px color-mix(in srgb, var(--text) 4%, transparent); /* a very soft lift */
    isolation: isolate;
    overflow: hidden;
    touch-action: pan-y; /* vertical scrolling stays the browser's, sideways is ours */
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    border-radius: 0.75rem;
    background: color-mix(in srgb, var(--glass) 25%, transparent);
  }

  /* the swipe's filling: a soft mint that follows the finger, pushing the entry along */
  .fill {
    position: absolute;
    inset: 0 auto 0 0;
    z-index: -1;
    display: flex;
    align-items: center;
    padding-left: var(--space-3);
    background: linear-gradient(to right, color-mix(in srgb, var(--accent) 24%, transparent), transparent);
    transition:
      width 0.25s ease-out,
      opacity 0.25s ease-out;
  }

  .line {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    min-width: 0;
    transition: translate 0.25s ease-out;
  }

  .moving {
    transition: none;
  }

  /* a check (or undo) shows in the space left behind, mint once far enough */
  .mark {
    display: grid;
    color: color-mix(in srgb, var(--accent) 45%, transparent);
    transition: color 0.15s; /* grows with the swipe, full size once far enough */
  }

  /* the buttons a swipe to the left brings in from the right */
  .actions {
    position: absolute;
    inset: 0 0 0 auto;
    display: flex;
    width: 204px; /* ACTIONS */
    transition: translate 0.25s ease-out;
  }

  .actions button {
    flex: 1;
    display: grid;
    place-items: center;
    border: none;
    background: color-mix(in srgb, var(--back, var(--color)) var(--tint, 14%), var(--bg));
    color: color-mix(in srgb, var(--color) var(--button-ink, var(--ink)), black);
    cursor: pointer;
  }

  .actions.moving {
    transition: none;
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

  /* in the day picker: no day at all, back to the inbox */
  .answers .to-inbox-answer {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.2rem;
    background: color-mix(in srgb, var(--blue) 18%, var(--surface));
    color: color-mix(in srgb, var(--blue) var(--ink), black);
  }

  .icon {
    color: var(--text-muted);
  }

  /* the folders to move into: one line each */
  .folders {
    display: grid;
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

  .folders button {
    width: 100%;
    padding: var(--space-2) var(--space-3);
    overflow: hidden;
    border: none;
    border-radius: 999px;
    background: color-mix(in srgb, var(--text-muted) 10%, transparent);
    color: var(--text);
    font: inherit;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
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

  .pick-day {
    --scale: 1.9;
  }






  .untrash {
    --color: var(--red);
    --tint: 18%;
  }

  /* a little icon in the corner hints at what holding the button does */
  .actions button {
    position: relative;
  }

  .actions :global(.hint) {
    position: absolute;
    right: 0.3rem;
    bottom: 0.25rem;
    opacity: 0.75;
  }

  .archive :global(.hint) {
    color: color-mix(in srgb, var(--red) var(--ink), black);
  }

  .archive {
    --color: var(--purple);
    --tint: 24%;
  }

  .cancel {
    --color: var(--blue);
    --tint: 24%;
  }

  .tomorrow {
    --color: var(--orange);
    --back: var(--yellow); /* an orange sun on a yellow sky */
    --tint: 45%;
    --button-ink: max(var(--ink), 85%); /* orange darkens badly: only as much as needed */
  }

  /* on dark, all three are the same quiet tint (and yellow glares: orange instead) */
  @media (prefers-color-scheme: dark) {
    .actions button {
      --tint: 13%;
    }

    .tomorrow {
      --back: var(--orange);
    }
  }

  @media (hover: hover) and (pointer: fine) {
    .actions button:hover {
      background: color-mix(in srgb, var(--back, var(--color)) calc(var(--tint, 14%) + 10%), var(--bg));
    }
  }

  /* while pressed, buttons light up too (on touch as well) */
  .actions button:active {
    background: color-mix(in srgb, var(--back, var(--color)) calc(var(--tint, 14%) + 10%), var(--bg));
  }

  /* a done or canceled entry shows its status at the start: tapping it switches between done and canceled */
  .status {
    flex-shrink: 0;
    align-self: stretch;
    display: grid;
    place-items: center;
    width: 2.5rem;
    margin: calc(-1 * var(--space-2)) 0 calc(-1 * var(--space-2)) calc(-1 * var(--space-3));
    padding: 0;
    border: none;
    background: none;
    color: var(--accent);
    cursor: pointer;
  }

  .canceled .status {
    color: var(--red);
  }

  /* a done entry keeps the green from the side, and its check */
  .entry.done {
    background:
      linear-gradient(to right, color-mix(in srgb, var(--accent) 24%, transparent), transparent 6rem),
      color-mix(in srgb, var(--glass) 25%, transparent);
  }

  .entry.canceled {
    background:
      linear-gradient(to right, color-mix(in srgb, var(--red) 18%, transparent), transparent 6rem),
      color-mix(in srgb, var(--glass) 25%, transparent);
  }

  .mark.enough {
    color: var(--accent);
  }

  .time {
    flex-shrink: 0;
    min-width: 2.75rem;
    color: var(--text-muted);
    font-size: 0.8rem;
    font-variant-numeric: tabular-nums;
  }

  .title {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .done .title,
  .canceled .title,
  .done .time,
  .canceled .time {
    color: color-mix(in srgb, var(--text-muted) 70%, transparent);
    text-decoration: line-through;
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

  /* in the overdue entries: the day they were on, above their time */
  .when {
    display: inline-grid;
    justify-items: center;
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
