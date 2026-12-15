<script lang="ts">
  import {
    ArrowUp,
    AudioLines,
    AudioLinesX,
    CircleFadingPlus,
    CalendarDays,
    Clock,
    ClockFading,
    Cloud,
    CloudOff,
    Inbox,
    Plus,
    RotateCwFadingClock,
    Undo,
    Undo2
  } from '@lucide/svelte'
  import Ask from './Ask.svelte'
  import TimeSlide, { SLOTS, slotAt } from './TimeSlide.svelte'
  import { add, count, TITLE, type List } from '#lib/data.svelte.ts'
  import { day, view } from '#lib/selected.svelte.ts'
  import { droplet } from '#lib/droplet.ts'
  import { HOLD } from '#lib/hold.ts'
  import { canDictate, dictate, type Dictation } from '#lib/speech.ts'

  // what's being typed is kept on the device until it's saved: closing the app or changing pages loses nothing
  const DRAFT = 'qalmos-draft'
  const stored = () => {
    try {
      return localStorage.getItem(DRAFT) ?? ''
    } catch {
      return ''
    }
  }
  let title = $state(stored())

  // chronos: its timers (placeholders for now), and its popup
  const TIMERS = [
    { name: '💪 gym', minutes: 64 },
    { name: '🐢 qalmos', minutes: 208 },
    { name: '👨‍💻 T', minutes: 409 },
    { name: '😴 sleep', minutes: 462 },
    { name: '🧘‍♂️ meditation', minutes: 20 }
  ]
  const clock = (minutes: number) =>
    `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
  const share = (minutes: number) => Math.round((minutes / 1440) * 100) // of the day, in %
  // in rows of three at most, as even as can be, the fuller ones first (4: 2 + 2, 7: 3 + 2 + 2)
  const ROW = 3
  function inRows<T>(items: T[]) {
    const count = Math.ceil(items.length / ROW)
    let from = 0
    return Array.from({ length: count }, (_, row) =>
      items.slice(from, (from += Math.floor(items.length / count) + (row < items.length % count ? 1 : 0)))
    )
  }
  const rows = inRows(TIMERS)
  const total = TIMERS.reduce((sum, timer) => sum + share(timer.minutes), 0)
  let timing = $state(false)
  $effect(() => {
    try {
      if (title) localStorage.setItem(DRAFT, title)
      else localStorage.removeItem(DRAFT)
    } catch {
      // not kept: the draft lives only while the app is open
    }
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

  let speechReady = $state(false)
  let recognition = $state<Dictation | null>(null)
  let speechStatus = $state<{ lang: string; local: boolean } | null>(null)
  let speechHint = $state('')
  let keepKeyboard = false

  $effect(() => {
    if (!speechHint) return
    const timer = setTimeout(() => (speechHint = ''), 5000)
    return () => clearTimeout(timer)
  })

  function stayFocused() {
    if (recognition && keepKeyboard) input.focus()
  }

  $effect(() => {
    canDictate().then((ready) => (speechReady = ready))
  })

  async function toggleDictation(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
    droplet(event.currentTarget)
    if (recognition) {
      recognition.stop()
      recognition = null
      speechStatus = null
      return
    }

    speechHint = ''
    keepKeyboard = document.activeElement === input
    const before = title.trim() ? `${title.trim()} ` : ''
    recognition = await dictate(
      (text) => (title = before + text),
      (error) => {
        recognition = null
        speechStatus = null
        if (error === 'no-language') speechReady = false
        if (error === 'try again') speechHint = 'try again'
      },
      (lang, local) => (speechStatus = { lang, local })
    )
  }

  const fraction = $derived(
    slide ? Math.min(1, Math.max(0, (viewHeight - GRACE - slide.y) / (viewHeight - GRACE * 2))) : 0
  )
  const cancel = $derived(slide !== null && slide.x < viewWidth * 0.4) // the left 40% of the screen

  // the time slider opens by sliding away from the arrow, or by holding it (only on a day: a list has no time)
  let holding: ReturnType<typeof setTimeout> | undefined

  function slideStart(event: PointerEvent) {
    slid = false // a new press: a slide before it (whose click may never have come) is over
    if (view.list) return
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
      if (!cancel) send(day.selected, slotAt(fraction) / SLOTS)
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

  const inboxCount = $derived(count('inbox'))
  const shownCount = $derived(inboxCount > 999 ? '∞' : inboxCount) // up to 999, then ∞
  const hasText = $derived(title.trim() !== '')

  // without a day it goes to the inbox; the arrow and the keyboard's send key save it
  // on the day shown (whole day), sliding the arrow saves it at the chosen time
  // what's in the field right now (a fast typist's last letters may not have reached `title` yet)
  const typed = () => (title = input.value)

  // the field empties only once the entry is saved: on a failure, nothing typed is lost
  async function send(on?: Date, time?: number, list?: List) {
    const text = typed()
    if (text.trim() && (await add(text, on, time, list))) title = ''
  }

  // the keyboard's send key: sends when there is text, otherwise closes the keyboard
  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (typed().trim())
      view.list ? send(undefined, undefined, view.list) : send(day.selected) // into the list shown, or on the day
    else input.blur()
  }
</script>

<form onsubmit={submit}>
  <button
    type="button"
    class="chip inbox"
    class:ready={hasText}
    aria-label={hasText ? 'add to inbox' : view.list ? 'back to the calendar' : `inbox, ${inboxCount} tasks`}
    onclick={(event) => {
      droplet(event.currentTarget)
      // with text it goes to the inbox; empty, it opens (or closes) the inbox list
      if (typed().trim()) send()
      else view.list = view.list ? null : 'inbox'
    }}
  >
    <!-- inside a list (inbox, trash…) it leads back to the calendar -->
    {#if view.list && !hasText}
      <CalendarDays size={20} strokeWidth={1.5} aria-hidden="true" />
    {:else}
      <Inbox size={20} strokeWidth={1.5} aria-hidden="true" />
    {/if}
    <span class="count">
      {#if hasText}
        <Undo size={16} strokeWidth={2} aria-hidden="true" />
      {:else if view.list}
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
      maxlength={TITLE}
      aria-label="type a title here"
      autocomplete="off"
      enterkeyhint="send"
    />

    {#if hasText && !recognition}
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
        {#if !view.list}<Clock class="clock" size={9} strokeWidth={2.25} aria-hidden="true" />{/if}
      </button>
    {:else if speechReady}
      <button
        type="button"
        class="action"
        class:listening={recognition}
        aria-label={recognition ? 'stop dictation' : 'start dictation'}
        aria-pressed={recognition !== null}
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
  <Ask open={timing} onclose={() => (timing = false)}>
    <div class="timers">
      {#each rows as row, index (index)}
        <ul>
          {#each row as timer (timer.name)}
            <li>
              <button type="button">
                <span class="name">{timer.name}</span>
                <span class="number">
                  {share(timer.minutes)}<span class="unit">%</span>
                  <span class="dot">•</span>
                  {clock(timer.minutes)}
                </span>
              </button>
            </li>
          {/each}
        </ul>
      {/each}
    </div>
    <div class="answers">
      <button type="button" class="no" aria-label="back" onclick={() => (timing = false)}><Undo2 size={20} /></button>
      <!-- a new timer (nothing behind it yet) -->
      <!-- all the timers together, as a share of the day -->
      <span class="total" aria-label="all together, {total}%">
        <RotateCwFadingClock size={16} strokeWidth={1.5} aria-hidden="true" />
        <span class="number">{total}<span class="unit">%</span></span>
      </span>
      <button type="button" class="new-timer" aria-label="new timer"><CircleFadingPlus size={20} /></button>
    </div>
  </Ask>
  {#if speechStatus}
    <p class="speech-status">
      {speechStatus.lang}
      {#if speechStatus.local}
        <CloudOff size={12} strokeWidth={1.5} aria-hidden="true" /> only local processing…
      {:else}
        <Cloud size={12} strokeWidth={1.5} aria-hidden="true" /> cloud processing…
      {/if}
    </p>
  {:else if speechHint}
    <p class="speech-status">
      <AudioLinesX size={12} strokeWidth={1.5} aria-hidden="true" />
      {speechHint}
    </p>
  {/if}
</form>

<svelte:window bind:innerWidth={viewWidth} bind:innerHeight={viewHeight} />

{#if slide}
  <TimeSlide {fraction} {cancel} title={title.trim()} bind:cancelCircle />
{/if}

<style>
  /* chronos' popup: the same narrow margin all around, so its timers get the width */
  :global(dialog:has(.timers)) {
    width: 24rem; /* room for three timers a row */
    max-width: calc(100% - var(--space-3)); /* nearer the screen's edges than the browser's own limit */
    padding: var(--space-2);
  }

  /* a new timer: a light green */
  .answers .new-timer {
    background: color-mix(in srgb, var(--green) 18%, var(--surface));
    color: color-mix(in srgb, var(--green) var(--ink), black);
  }

  /* the timers' total, in the popup's bottom right corner */
  .total {
    position: absolute;
    right: var(--space-3);
    bottom: var(--space-3);
    display: flex;
    align-items: center;
    gap: 0.2rem;
    color: var(--text-muted);
    font-size: 0.85rem;
  }

  /* chronos' timers: a name, then its time and share of the day */
  .timers {
    display: grid;
    grid-template-columns: minmax(0, 1fr); /* rows no wider than the popup */
    gap: var(--space-1);
    margin: 0 0 var(--space-2);
  }

  /* a row's timers share its whole width */
  .timers ul {
    display: flex;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .timers li {
    flex: 1 1 0;
    min-width: 0;
  }

  /* a name too long for its timer ends in "…" */
  .timers .name {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .timers button {
    display: grid;
    width: 100%;
    justify-items: center;
    padding: var(--space-2) var(--space-3);
    line-height: 1.4;
    border: none;
    border-radius: 1rem;
    background: color-mix(in srgb, var(--text-muted) 10%, transparent);
    color: var(--text);
    font: inherit;
    white-space: nowrap;
    cursor: pointer;
  }

  .timers button:active {
    background: color-mix(in srgb, var(--accent) 24%, transparent);
  }

  /* a percent sign, smaller than its number */
  .unit {
    font-size: 0.7em;
  }

  /* the second line, its share and time: a bit grey */
  .timers .number {
    color: var(--text-muted);
  }

  .timers .dot {
    color: var(--text-muted);
    font-size: 0.6em;
    vertical-align: 0.15em;
  }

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
    background: color-mix(in srgb, var(--glass) 25%, transparent); /* same as the tabbar pills */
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
