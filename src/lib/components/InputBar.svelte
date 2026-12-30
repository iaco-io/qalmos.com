<script lang="ts">
  import {
    ArrowUp,
    AudioLines,
    AudioLinesX,
    CalendarDays,
    Clock,
    ClockFading,
    Cloud,
    CloudOff,
    Inbox,
    Plus,
    Undo,
    Undo2
  } from '@lucide/svelte'
  import Chronos from './Chronos.svelte'
  import { keep, read } from '#lib/stored.ts'
  import TimeSlider, { SLOTS, slotAt } from './TimeSlider.svelte'
  import { add, count, firstNotebook, notebooks, TITLE_MAX, type List } from '#lib/data.svelte.ts'
  import { day, shownNotebook, view } from '#lib/ui.svelte.ts'
  import { goto } from '$app/navigation'
  import { resolve } from '$app/paths'
  import { droplet } from '#lib/droplet.ts'
  import { HOLD } from '#lib/hold.ts'
  import { Dictation } from '#lib/dictation.svelte.ts'

  // on the agenda it adds tasks (on the day, or into the list shown); with notes (the me page), notes
  // into the notebook shown
  let { notes = false }: { notes?: boolean } = $props()

  // the list it adds into: the notebook (on the me page), or the agenda's list; none: the day
  const list = $derived(notes ? shownNotebook.id : view.list)

  // what's being typed is kept on the device until it's saved: closing the app or changing pages loses nothing
  const DRAFT = 'qalmos-draft'
  let title = $state(read(DRAFT) ?? '')

  // chronos' popup: its timers
  let timing = $state(false)
  $effect(() => {
    keep(DRAFT, title || null)
  })
  let input: HTMLInputElement
  let viewWidth = $state(0)
  let viewHeight = $state(0)

  const GRACE = 96
  const THRESHOLD = 80

  let start: { x: number; y: number } | null = null
  let slide = $state<{ x: number; y: number } | null>(null)
  let slid = false
  let cancelCircle = $state<HTMLElement>()

  // dictation: the words go into the field (and the keyboard stays, if it was open)
  const dictation = new Dictation()
  $effect(() => dictation.check())
  let keepKeyboard = false

  function stayFocused() {
    if (dictation.listening && keepKeyboard) input.focus()
  }

  function toggleDictation(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
    droplet(event.currentTarget)
    if (!dictation.listening) keepKeyboard = document.activeElement === input
    dictation.toggle(title, (text) => (title = text))
  }

  const fraction = $derived(
    slide ? Math.min(1, Math.max(0, (viewHeight - GRACE - slide.y) / (viewHeight - GRACE * 2))) : 0
  )
  const cancel = $derived(slide !== null && slide.x < viewWidth * 0.4) // the left 40% of the screen

  // the time slider opens by sliding away from the arrow, or by holding it (only on a day: a list has no time)
  let holding: ReturnType<typeof setTimeout> | undefined

  function slideStart(event: PointerEvent) {
    slid = false // a new press: a slide before it (whose click may never have come) is over
    if (list && !notes) return // in a list (the agenda's), no time; notes can have one
    start = { x: event.clientX, y: event.clientY }
    const button = event.currentTarget as Element
    button.setPointerCapture(event.pointerId)
    holding = setTimeout(() => {
      if (!start || slide) return
      input.blur()
      slide = { ...start }
    }, HOLD)
  }

  function slideMove(event: PointerEvent) {
    if (!start) return
    if (!slide && Math.hypot(event.clientX - start.x, event.clientY - start.y) < THRESHOLD) return
    clearTimeout(holding)
    if (!slide) input.blur()
    slide = { x: event.clientX, y: event.clientY }
  }

  function slideEnd() {
    clearTimeout(holding)
    if (slide) {
      slid = true
      if (cancel && cancelCircle) droplet(cancelCircle)
      if (!cancel)
        notes ? sendNote(day.selected, slotAt(fraction) / SLOTS) : send(day.selected, slotAt(fraction) / SLOTS)
      input.focus()
    }
    start = null
    slide = null
  }

  function sendClick(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
    if (!slid) return droplet(event.currentTarget)
    event.preventDefault()
    slid = false
  }

  const inList = $derived(!notes && view.list) // the agenda shows a list (not a day)
  const inboxCount = $derived(count('inbox'))
  const shownCount = $derived(inboxCount > 999 ? '∞' : inboxCount) // up to 999, then ∞
  const hasText = $derived(title.trim() !== '')

  // without a day it goes to the inbox; the arrow and the keyboard's send key save it
  // on the day shown (whole day), sliding the arrow saves it at the chosen time
  // what's in the field right now (a fast typist's last letters may not have reached `title` yet)
  const typed = () => (title = input.value)

  // the field empties only once the entry is saved: on a failure, nothing typed is lost
  async function send(on?: Date, time?: number, into?: List) {
    const text = typed()
    if (text.trim() && (await add(text, on, time, into))) title = ''
  }

  // into the notebook shown: the one chosen, if it's still there, else the first (as the me page shows it);
  // with none yet, the first one, 📒 notes, made for it. slid, it has a time too
  const books = notebooks()
  async function sendNote(on?: Date, time?: number) {
    const chosen = books.rows.find((book) => book.id === shownNotebook.id) ?? books.rows[0]
    const notebook = (shownNotebook.id = chosen?.id ?? (await firstNotebook()))
    if (notebook) send(on, time, notebook)
  }

  // the keyboard's send key: sends when there is text, otherwise closes the keyboard
  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (!typed().trim()) input.blur()
    else if (notes) sendNote()
    else if (view.list)
      send(undefined, undefined, view.list) // into the list shown, or on the day
    else send(day.selected)
  }
</script>

<form onsubmit={submit}>
  <button
    type="button"
    class="chip inbox"
    class:ready={hasText}
    aria-label={hasText ? 'add to inbox' : inList ? 'back to the calendar' : `inbox, ${inboxCount} tasks`}
    onclick={(event) => {
      droplet(event.currentTarget)
      // with text it goes to the inbox; empty, it opens (or closes) the inbox list (from notes, on the agenda)
      if (typed().trim()) send()
      else if (notes) {
        view.list = 'inbox'
        goto(resolve('/agenda'))
      } else view.list = view.list ? null : 'inbox'
    }}
  >
    <!-- inside a list (inbox, trash…) it leads back to the calendar -->
    {#if inList && !hasText}
      <CalendarDays size={20} strokeWidth={1.5} aria-hidden="true" />
    {:else}
      <Inbox size={20} strokeWidth={1.5} aria-hidden="true" />
    {/if}
    <span class="count">
      {#if hasText}
        <Undo size={16} strokeWidth={2} aria-hidden="true" />
      {:else if inList}
        <Undo2 size={16} strokeWidth={2} aria-hidden="true" />
      {:else}
        <span class="number">{shownCount}</span>
      {/if}
    </span>
  </button>

  <div class="field">
    <!-- a "+" while empty: an icon, so it is exactly centred and the cursor keeps its normal size -->
    {#if !title}
      <Plus class="plus" size={22} strokeWidth={1.25} aria-hidden="true" />
    {/if}
    <input
      bind:this={input}
      onblur={stayFocused}
      bind:value={title}
      maxlength={TITLE_MAX}
      aria-label="type a title here"
      autocomplete="off"
      enterkeyhint="send"
    />

    {#if hasText && !dictation.listening}
      <button
        type="submit"
        class="action send"
        aria-label="save it"
        onpointerdown={slideStart}
        onpointermove={slideMove}
        onpointerup={slideEnd}
        onpointercancel={slideEnd}
        onclick={sendClick}
      >
        <ArrowUp size={18} strokeWidth={2} aria-hidden="true" />
        {#if notes || !list}<Clock class="clock" size={9} strokeWidth={2.25} aria-hidden="true" />{/if}
      </button>
    {:else if dictation.ready}
      <button
        type="button"
        class="action"
        class:listening={dictation.listening}
        aria-label={dictation.listening ? 'stop dictation' : 'start dictation'}
        aria-pressed={dictation.listening}
        onclick={toggleDictation}
      >
        <AudioLines size={20} strokeWidth={1.5} aria-hidden="true" />
      </button>
    {/if}
  </div>

  <!-- chronos, while the field is empty: a clock and its time, a twin of the inbox button; it opens the timers -->
  {#if !hasText}
    <button
      type="button"
      class="chip chronos"
      aria-label="chronos, 00:00"
      onclick={(event) => {
        droplet(event.currentTarget)
        timing = true
      }}
    >
      <ClockFading size={20} strokeWidth={1.5} aria-hidden="true" />
      <span class="number">00:00</span>
    </button>
  {/if}
  <Chronos bind:open={timing} />
  {#if dictation.status}
    <p class="speech-status">
      {dictation.status.lang}
      {#if dictation.status.local}
        <CloudOff size={12} strokeWidth={1.5} aria-hidden="true" /> only local processing…
      {:else}
        <Cloud size={12} strokeWidth={1.5} aria-hidden="true" /> cloud processing…
      {/if}
    </p>
  {:else if dictation.hint}
    <p class="speech-status">
      <AudioLinesX size={12} strokeWidth={1.5} aria-hidden="true" />
      {dictation.hint}
    </p>
  {/if}
</form>

<svelte:window bind:innerWidth={viewWidth} bind:innerHeight={viewHeight} />

{#if slide}
  <TimeSlider {fraction} {cancel} title={title.trim()} bind:cancelCircle />
{/if}

<style>
  form {
    position: relative;
    grid-area: input;
    display: flex;
    align-items: center;
    gap: calc(var(--space-2) * 0.6);
    padding: var(--space-2) var(--space-3);
  }

  .inbox,
  .chronos {
    justify-content: center;
    min-width: 70px; /* both the same, so the field sits in the middle */
    background: color-mix(in srgb, var(--glass) 25%, transparent); /* same as the weekbar pills */
    font-size: 0.85rem;
    line-height: 1;
  }

  /* chronos a little narrower: its clock and time closer, less room at its ends */
  .chronos {
    gap: 0.2rem;
    padding: 0 0.25rem;
  }

  .count {
    display: grid;
    place-items: center;
    width: max(2ch, 1rem);
  }

  .number {
    text-box: trim-both cap alphabetic;
    font-variant-numeric: tabular-nums;
  }

  .inbox.ready {
    background: var(--accent);
    color: var(--surface);
  }

  .field {
    position: relative;
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    height: 2.5rem;
    padding: 0 0.25rem;
    background: var(--glass);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    border: 1px solid var(--field-border);
    border-radius: 999px;
  }

  input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: none;
    color: var(--text);
    font: inherit;
    font-size: 1rem;
  }

  .field :global(.plus) {
    position: absolute;
    left: 0.6rem;
    top: 50%;
    translate: 0 -50%;
    color: var(--text-muted);
    pointer-events: none;
  }

  .action {
    display: grid;
    place-items: center;
    width: 2rem;
    height: 2rem;
    border: none;
    border-radius: 50%;
    background: none;
    color: var(--text-muted);
    font: inherit;
    cursor: pointer;
  }

  .speech-status {
    position: absolute;
    bottom: 100%;
    left: var(--space-3);
    right: var(--space-3);
    display: flex;
    justify-content: center;
    align-items: center;
    gap: var(--space-1);
    margin: 0;
    font-size: 0.7rem;
    color: var(--text-muted);
  }

  .listening {
    color: var(--accent);
    animation: listen 1.2s ease-in-out infinite;
  }

  @keyframes listen {
    50% {
      background: var(--accent-soft);
      scale: 1.08;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .listening {
      animation: none;
      background: var(--accent-soft);
    }
  }

  .send {
    position: relative;
    touch-action: none;
    width: 2.75rem;
    border-radius: 999px;
    background: var(--accent);
    color: var(--surface);
  }

  /* a hint that sliding the arrow picks a time; the arrow stays centred */
  .send :global(.clock) {
    position: absolute;
    right: 0.35rem;
    bottom: 0.2rem;
    opacity: 0.8;
  }

  @media (min-width: 768px) {
    form {
      width: min(100%, 40rem);
      justify-self: center;
      padding-bottom: calc(var(--space-3) + env(safe-area-inset-bottom));
    }
  }

  /* with a mouse, the buttons light up in mint */
  @media (hover: hover) and (pointer: fine) {
    .inbox:hover,
    .chronos:hover {
      background: color-mix(in srgb, var(--accent) 20%, transparent);
    }

    .action:not(.send):hover {
      background: color-mix(in srgb, var(--accent) 15%, transparent);
      color: var(--accent);
    }

    .send:hover {
      background: color-mix(in srgb, var(--accent) 85%, white);
    }
  }

  /* while pressed, buttons light up too (on touch as well) */
  .inbox:active,
  .chronos:active {
    background: color-mix(in srgb, var(--accent) 20%, transparent);
  }

  .action:not(.send):active {
    background: color-mix(in srgb, var(--accent) 15%, transparent);
    color: var(--accent);
  }

  .send:active {
    background: color-mix(in srgb, var(--accent) 85%, white);
  }
</style>
