<script lang="ts">
  import {
    ChartNoAxesCombined,
    CloudOff,
    Notebook,
    Plus,
    QrCode,
    SearchX,
    SlidersHorizontal,
    Star
  } from '@lucide/svelte'
  import { BIODATA, USER } from '#lib/placeholders.ts'
  import {
    firstNotebook,
    notebooks,
    notes,
    reorderByTime,
    reorderList,
    searchEntries,
    sortFolder,
    reorderFolders,
    toggleArchived,
    trash,
    type Folder,
    type FolderId
  } from '#lib/data.svelte.ts'
  import { noteSearch, SEARCH_FROM, shownNotebook } from '#lib/ui.svelte.ts'
  import SearchBar from '#lib/components/SearchBar.svelte'
  import { mark, paint } from '#lib/colors.ts'
  import { openEntry } from '#lib/components/Editor.svelte'
  import FolderPopup from '#lib/components/FolderPopup.svelte'
  import { doubleTap } from '#lib/gestures.ts'
  import Loading from '#lib/components/Loading.svelte'
  import { settings } from '#lib/components/Settings.svelte'
  import { on } from 'svelte/events'
  import { droplet } from '#lib/droplet.ts'
  import SortButton from '#lib/components/SortButton.svelte'
  import { Reorder } from '#lib/reorder.svelte.ts'
  import { sameTime, sortList, type Sort } from '#lib/sorting.svelte.ts'
  import { listen } from '#lib/gestures.ts'

  // who, then a few body numbers (together, half the screen at most), standing still; over them, the notes
  // scroll on their own (bouncing as lists do), with their notebooks in a column on the right, scrolling along
  const books = notebooks()
  // the notebook shown: the one chosen before, otherwise the first (with none, 📒 comes by itself)
  const shown = $derived(books.rows.find((book) => book.id === shownNotebook.id) ?? books.rows[0])
  $effect(() => {
    if (books.loaded && !books.rows.length) firstNotebook()
    if (shown && !shownNotebook.id) shownNotebook.id = shown.id // new notes go into it
  })
  const list = notes(() => shown?.id ?? null)

  // pulled down, a search over all the notes (3 characters or more): what it finds, in place of the notebook's
  const term = $derived(noteSearch.text.trim())
  const finding = $derived(noteSearch.open && term.length >= SEARCH_FROM)
  const found = searchEntries(() => (finding ? { text: term, limit: 200, notes: true } : null))
  const cards = $derived(finding ? found : list)
  // the notes, sorted as picked; in their own order (custom), moved by hand with a long press
  // (each notebook keeps its own sort)
  const sort: Sort = $derived(shown?.sort ?? 'custom')
  const moving = new Reorder(
    () => sortList(list.rows, sort),
    (rows) => (sort === 'time' ? reorderByTime(rows) : reorderList(rows)),
    {
      enabled: () => !finding && sort !== 'title',
      together: (a, b) => sort !== 'time' || sameTime(a, b),
      toss: (row, where) => (where === 'trash' ? trash(row) : toggleArchived(row))
    }
  )
  // the notebooks, moved by hand too (a long press, let go where it was: edit it)
  const shelving = new Reorder(
    () => books.rows,
    (rows) => reorderFolders(rows),
    { still: (book) => popup.edit(book) }
  )
  const shownNotes = $derived(finding ? found.rows : moving.rows)

  let popup: FolderPopup
  const opened = (id: FolderId) => (shownNotebook.id = id)
  const removed = (id: FolderId) => shownNotebook.id === id && (shownNotebook.id = null)

  // a tap shows a notebook; a second tap, soon after, edits it
  const twice = doubleTap()
  function choose(event: MouseEvent & { currentTarget: HTMLElement }, book: Folder) {
    droplet(event.currentTarget)
    shownNotebook.id = book.id
    if (twice(book.id)) popup.edit(book)
  }

  // a notebook's color, or a quiet grey without one
  const tint = (book: Folder | undefined) => paint(book?.color ?? null) ?? 'var(--text-muted)'
  let above = $state(0) // the height of who and biodata: the notes start below it
  let wide = $state(0) // the scroller's width, and the notes sheet's (for the mask that rounds its top)
  let sheet = $state(0)
  let title = $state<HTMLElement>()
  let under = $state(false) // what's under the title (the search bar, or the notes) has scrolled under it: it fades it out

  const scrolled = () =>
    (under =
      !!title?.nextElementSibling &&
      title.nextElementSibling.getBoundingClientRect().top < title.getBoundingClientRect().bottom - 1)

  // who and biodata lie under the notes' scroller: on its empty top, a finger presses the button below
  // (it lights up, as buttons do while pressed), and a tap clicks it
  function buttonBelow(event: MouseEvent & { currentTarget: HTMLElement }) {
    if (!(event.target instanceof Element) || !event.target.matches('.room')) return
    const scroller = event.currentTarget
    scroller.style.pointerEvents = 'none'
    const below = document.elementFromPoint(event.clientX, event.clientY)
    scroller.style.pointerEvents = ''
    return below?.closest('button')
  }

  function press(event: PointerEvent & { currentTarget: HTMLElement }) {
    const button = buttonBelow(event)
    if (!button) return
    button.classList.add('pressed')
    const release = () => {
      button.classList.remove('pressed')
      off()
    }
    const off = listen(
      on(window, 'pointerup', release),
      on(window, 'pointercancel', release),
      on(event.currentTarget, 'scroll', release)
    )
  }

  const passThrough = (event: MouseEvent & { currentTarget: HTMLElement }) => buttonBelow(event)?.click()

  // its buttons answer a tap with a droplet, also one passed through
  function splash(event: MouseEvent) {
    const button = event.target instanceof Element && event.target.closest('button')
    if (button) droplet(button)
  }
</script>

<div class="me">
  <div class="about" bind:clientHeight={above} onclick={splash} role="presentation">
    <section class="banner">
      <div class="photo" aria-hidden="true">{USER.initial}</div>
      <!-- first line: the name, settings and pro; below: the other buttons -->
      <div class="line">
        <h1>{USER.name}</h1>
        <button type="button" class="icon" aria-label="settings" onclick={() => (settings.open = true)}>
          <SlidersHorizontal size={22} strokeWidth={1.5} />
        </button>
        <button type="button" class="pro"><Star size={16} strokeWidth={2} fill="currentColor" />PRO</button>
      </div>
      <div class="line">
        <button type="button" class="icon" aria-label="not synced yet">
          <CloudOff size={22} strokeWidth={1.5} />
        </button>
        <button type="button" class="icon" aria-label="share"><QrCode size={22} strokeWidth={1.5} /></button>
      </div>
    </section>

    <h2>
      <ChartNoAxesCombined size={18} strokeWidth={1.75} aria-hidden="true" />biodata
      <!-- more biodata (a placeholder for now) -->
      <button type="button" class="more">more<Plus size={14} strokeWidth={2} aria-hidden="true" /></button>
    </h2>
    <ul class="biodata">
      {#each BIODATA as data (data.label)}
        <li>
          <span class="value number">
            {data.value}{#if data.unit}<small>{data.unit}</small>{/if}
          </span>
          <span class="label">{data.label}</span>
        </li>
      {/each}
    </ul>
  </div>

  <!-- the notes scroll on their own (and bounce), up over who and biodata, which stand still -->
  <div
    class="scroller"
    data-scroll
    bind:clientWidth={wide}
    style:--left="{(wide - sheet - 2) / 2}px"
    style:--sheet="{sheet + 2}px"
    onpointerdown={press}
    onclick={passThrough}
    onscroll={scrolled}
    role="presentation"
  >
    <div class="room" style:height="{above}px"></div>
    <section class="notes" bind:clientWidth={sheet}>
      <h2 bind:this={title} class:under>
        <Notebook size={18} strokeWidth={1.75} aria-hidden="true" />notes
        {#if shown}<span class="shown" style:--book={tint(shown)} data-color={shown.color}>{shown.name}</span>{/if}
      </h2>
      <!-- pulled down: a search over the notes -->
      <SearchBar search={noteSearch} tag="div" />
      <div class="shelf" style:--book={tint(shown)}>
        <ul class="grid" {@attach moving.attach}>
          {#if cards.pending}<li class="wait"><Loading /></li>{/if}
          {#each shownNotes as note (note.id)}
            <li data-id={note.id}>
              <button
                type="button"
                class="note"
                onclick={(event) => {
                  droplet(event.currentTarget)
                  openEntry(note)
                }}
              >
                <strong>{note.title}</strong>
                <p>{note.description}</p>
              </button>
            </li>
          {/each}
          <!-- a search that found nothing -->
          {#if finding && !cards.pending && cards.rows.length === 0}
            <li class="nothing"><SearchX size={22} strokeWidth={1.5} aria-label="nothing found" /></li>
          {/if}
          <!-- how they're sorted: in the middle of the grid's width, under its cards -->
          {#if !finding && list.rows.length > 1}<li class="sort-row">
              <SortButton {sort} onpick={(picked) => shown && sortFolder(shown.id, picked)} />
            </li>{/if}
        </ul>
        <!-- a tap shows a notebook, a double tap (or a long press) edits it, a long press moves it; the last one makes a new one (gone while searching) -->
        {#if !finding}<ul class="notebooks" aria-label="notebooks" {@attach shelving.attach}>
            {#each shelving.rows as book (book.id)}
              <li data-id={book.id}>
                <button
                  type="button"
                  style:--book={tint(book)}
                  data-color={book.color}
                  aria-label={book.name}
                  aria-pressed={book.id === shown?.id}
                  onclick={(event) => choose(event, book)}
                >
                  {mark(book.name ?? '')}
                </button>
              </li>
            {/each}
            <li>
              <button
                type="button"
                class="new"
                style:--book="var(--text-muted)"
                aria-label="new notebook"
                onclick={(event) => {
                  droplet(event.currentTarget)
                  popup.create()
                }}
              >
                <Plus size={20} strokeWidth={1.75} />
              </button>
            </li>
          </ul>{/if}
      </div>
    </section>
  </div>
</div>

<FolderPopup bind:this={popup} type="notebook" oncreate={opened} onremove={removed} />

<style>
  /* the page doesn't scroll itself: the notes do, in their own scroller */
  :global(main:has(.me)) {
    overflow: clip; /* not hidden: a focused tab at the edge would scroll it sideways */
  }

  :global(.content:has(> .me)) {
    position: relative; /* the page's own slot (its track slides, so main can't hold it) */
  }

  .me {
    --top: max(var(--space-3), var(--overlap-top)); /* clear of the phone's status bar */
    position: absolute;
    inset: 0;
  }

  /* who and biodata stand still (half the screen at most, about a phone's half on a big screen) */
  .about {
    position: absolute;
    top: var(--top);
    left: 50%;
    width: min(100% - 2 * var(--space-3), 44rem);
    max-height: min(50dvh, 28rem); /* anything taller goes under the notes, which start below it */
    translate: -50% 0;
  }

  /* it starts at the top's margin, so the notes scrolled away disappear there, under the sheet's top */
  /* its top edge has the sheet's rounded corners: what scrolls past them (the notebooks, at the sheet's
     edge) disappears there, rather than show outside the rounded top while who and biodata show around it */
  .scroller {
    --r: 1.25rem;
    position: absolute;
    inset: var(--top) 0 0;
    overflow-y: auto;
    --corner: black calc(var(--r) - 0.5px), transparent var(--r);
    --mask:
      radial-gradient(circle at var(--r) var(--r), var(--corner)) var(--left) 0 / var(--r) var(--r) no-repeat,
      radial-gradient(circle at 0 var(--r), var(--corner)) calc(var(--left) + var(--sheet) - var(--r)) 0 / var(--r)
        var(--r) no-repeat,
      linear-gradient(black, black) calc(var(--left) + var(--r)) 0 / calc(var(--sheet) - 2 * var(--r)) var(--r)
        no-repeat,
      linear-gradient(black, black) 0 var(--r) / 100% 100% no-repeat;
    -webkit-mask: var(--mask);
    mask: var(--mask);
  }

  .banner {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    column-gap: var(--space-3);
  }

  .line {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    min-width: 0;
  }

  /* the buttons below the name line up with its start */
  .line:last-child {
    margin-left: -0.6rem;
  }

  .photo {
    display: grid;
    flex: none;
    place-items: center;
    grid-row: span 2;
    width: 5.5rem;
    height: 5.5rem;
    border-radius: 50%;
    background: linear-gradient(135deg, var(--mint), var(--accent));
    color: var(--on-forest);
    font-size: 2.25rem;
  }

  h1 {
    flex: 1;
    min-width: 0;
    margin: 0;
    overflow: hidden;
    font-size: 1.25rem;
    font-weight: var(--weight-normal);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* while pressed, buttons light up (on touch as well, also through the notes' scroller) */
  .icon:active,
  .icon:global(.pressed) {
    background: color-mix(in srgb, var(--accent) 20%, transparent);
  }

  .pro:active,
  .pro:global(.pressed) {
    filter: brightness(1.1);
  }

  .icon {
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    border: none;
    border-radius: 50%;
    --chip-color: var(--accent); /* a tap lights it up, mint */
    background: none;
    color: var(--text-muted);
    cursor: pointer;
  }

  .icon:active {
    background: color-mix(in srgb, var(--text-muted) 15%, transparent);
  }

  /* pro: golden */
  .pro {
    display: flex;
    align-items: center;
    gap: 0.2rem;
    margin-left: var(--space-1);
    padding: 0.45rem 0.8rem;
    border: none;
    border-radius: 999px;
    --chip-color: var(--yellow); /* its droplet's ring is gold */
    background: linear-gradient(135deg, color-mix(in srgb, var(--yellow) 85%, white), var(--yellow));
    color: color-mix(in srgb, var(--yellow) 35%, black);
    font: inherit;
    font-size: 0.85rem;
    font-weight: 650;
    letter-spacing: 0.04em;
    cursor: pointer;
  }

  h2 {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: var(--space-3) 0 var(--space-2);
    color: var(--text-muted);
    font-size: 0.9rem;
    font-weight: var(--weight-normal);
  }

  /* on the title's line, at its far right */
  .more {
    display: flex;
    align-items: center;
    gap: 0.2rem;
    margin: 0 -0.5rem 0 auto; /* its words end with the tiles; its glow goes past them */
    padding: 0.2rem 0.5rem;
    border: none;
    border-radius: 999px;
    --chip-color: var(--accent);
    background: none;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.8rem;
    cursor: pointer;
  }

  .more:active,
  .more:global(.pressed) {
    background: color-mix(in srgb, var(--accent) 20%, transparent);
  }

  .biodata {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .biodata li {
    display: grid;
    gap: 0.1rem;
    padding: var(--space-2);
    border-radius: 0.75rem;
    background: var(--surface);
    border: 1px solid var(--border); /* inside the box: a scrolling list would clip a shadow outside it */
  }

  .value {
    font-size: 1rem;
    white-space: nowrap;
  }

  .value small {
    margin-left: 0.15em;
    color: var(--text-muted);
    font-size: 0.65rem;
  }

  .label {
    overflow: hidden;
    color: var(--text-muted);
    font-size: 0.7rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* the notes: a sheet on the page's own background, its top rounded and edged in light grey, at least
     as tall as the screen (its sides never stop short), clear of the bars at the bottom */
  .notes {
    position: relative;
    z-index: 1;
    min-height: 100%;
    max-width: calc(44rem + 2 * var(--space-3));
    margin: var(--space-3) auto 0;
    padding: 0 var(--space-3) calc(var(--overlap) + var(--space-4));
    border: 1px solid var(--border);
    border-block: none;
    border-radius: 1.25rem 1.25rem 0 0;
    background: var(--bg);
    --head: 3rem;
  }

  /* the notes' title stays on top as they scroll, and the notebooks right under it */
  .notes h2 {
    position: sticky;
    top: 0;
    z-index: 1;
    height: var(--head);
    margin: 0 calc(-1px - var(--space-3));
    padding: var(--space-1) var(--space-3) 0 calc(var(--space-3) + 1px); /* a hair in, as the cards round off */
    border: 1px solid var(--border);
    border-bottom: none;
    border-radius: 1.25rem 1.25rem 0 0; /* the sheet's top, staying as the notes scroll */
    background: var(--bg);
  }

  /* under the title, the notes fade out rather than meet a sharp edge */
  .notes h2::after {
    position: absolute;
    top: 100%;
    right: 0;
    left: 0;
    height: var(--space-4);
    background: linear-gradient(var(--bg), transparent);
    content: '';
    opacity: 0;
    transition: opacity 0.2s;
    pointer-events: none;
  }

  .notes h2.under::after {
    opacity: 1;
  }

  /* the search bar: 10px of room under it (its own 8, and 2 more) */
  .notes :global(.search) {
    margin-bottom: 2px;
  }

  .sort-row {
    grid-column: 1 / -1; /* the grid's whole width */
    display: flex;
    justify-content: center;
  }

  .shelf {
    display: flex;
    align-items: flex-start;
    gap: var(--space-2);
  }

  .grid {
    display: grid;
    flex: 1;
    grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr));
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  /* every card is 4 lines tall: its title (3 at most), and its text in the lines left */
  /* moved, it's glass (the copy's background, app.css's .lifted) */
  :global(.lifted) .note {
    background: transparent;
  }

  .note {
    --line: 1.2rem;
    --chip-color: var(--book); /* its droplet takes the notebook's color */
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    width: 100%;
    color: var(--text);
    font: inherit;
    text-align: left;
    cursor: pointer;
    height: calc(4 * var(--line) + var(--space-1) + 2 * var(--space-3) + 2px);
    padding: var(--space-3);
    border-radius: 0.75rem;
    background: var(--surface);
    border: 1px solid var(--border); /* inside the box: a scrolling list would clip a shadow outside it */
  }

  .note strong {
    display: -webkit-box;
    flex: none;
    overflow: hidden;
    font-weight: 600;
    font-size: 0.9rem;
    line-height: var(--line);
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
  }

  .note p {
    display: -webkit-box;
    flex: 1 1 0;
    min-height: var(--line);
    margin: var(--space-1) 0 0;
    overflow: hidden;
    color: var(--text-muted);
    font-size: 0.8rem;
    line-height: var(--line);
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
  }

  /* the notebooks: a column of soft tabs, each with its emoji or letters, rounded on the left only */
  /* the notebooks scroll along with the notes (past them, if there are more tabs than notes) */
  .notebooks {
    display: grid;
    align-content: start;
    flex: none;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .notebooks button {
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 3.1rem;
    border: none;
    border-radius: 0.75rem 0 0 0.75rem;
    --chip-color: var(--book); /* its droplet and glow take its own color */
    background: color-mix(in srgb, var(--book) 18%, transparent);
    color: color-mix(in srgb, var(--book) var(--ink), black);
    font: inherit;
    font-size: 1.1rem;
    font-weight: 600;
    cursor: pointer;
  }

  /* waiting for the notebook's notes: across the grid */
  .nothing {
    grid-column: 1 / -1;
    justify-self: center;
    padding: var(--space-3);
    color: var(--text-muted);
  }

  .wait {
    grid-column: 1 / -1;
  }

  /* a note lights up while pressed, as buttons do */
  .note:active {
    background: color-mix(in srgb, var(--book) 14%, var(--surface));
  }

  @media (hover: hover) and (pointer: fine) {
    .note:hover {
      background: color-mix(in srgb, var(--book) 8%, var(--surface));
    }
  }

  /* the notebook shown, a small pill by the title in its color */
  .shown {
    padding: 0.15rem 0.6rem;
    border-radius: 999px;
    background: color-mix(in srgb, var(--book) 22%, transparent);
    color: color-mix(in srgb, var(--book) var(--ink), var(--text));
    font-size: 0.75rem;
    font-weight: 550;
    white-space: nowrap;
  }

  /* while pressed, it lights up as buttons do; the chosen one stays a little stronger */
  .notebooks button:active {
    background: color-mix(in srgb, var(--book) 28%, transparent);
  }

  .notebooks button[aria-pressed='true'] {
    background: color-mix(in srgb, var(--book) 34%, transparent);
  }

  /* black on the dark theme and white on the light one would vanish: there, the text takes the page's own
     colour, and the tab (or pill) a thin ring in (a lifted shade of) the notebook's colour */
  .notebooks button[data-color='black'] {
    color: light-dark(color-mix(in srgb, var(--book) var(--ink), black), var(--text));
    box-shadow: inset 0 0 0 1px light-dark(transparent, #4a4a4a);
  }

  .notebooks button[data-color='white'] {
    color: light-dark(var(--text), color-mix(in srgb, var(--book) var(--ink), black));
    box-shadow: inset 0 0 0 1px light-dark(#cfcfcf, transparent);
  }

  .shown[data-color='black'] {
    color: light-dark(color-mix(in srgb, var(--book) var(--ink), var(--text)), var(--text));
    box-shadow: inset 0 0 0 1px light-dark(transparent, #4a4a4a);
  }

  .shown[data-color='white'] {
    color: light-dark(var(--text), color-mix(in srgb, var(--book) var(--ink), var(--text)));
    box-shadow: inset 0 0 0 1px light-dark(#cfcfcf, transparent);
  }

  .notebooks button:focus-visible {
    outline: none;
  }

  /* on a phone, they reach the screen's edge */
  @media (max-width: 767px) {
    .notebooks {
      margin-right: calc(1px - var(--space-3)); /* inside the sheet's edge */
    }
  }
</style>
