<script lang="ts">
  import { Inbox, AudioLines, AudioLinesX, ArrowUp, Undo, Cloud, CloudOff } from '@lucide/svelte';
  import TimeSlide from './TimeSlide.svelte';
  import { droplet } from '#lib/droplet.ts';
  import { canDictate, dictate, type Dictation } from '#lib/speech.ts';

  let title = $state('');
  let input: HTMLInputElement;
  let viewWidth = $state(0);
  let viewHeight = $state(0);

  const GRACE = 96;
  const THRESHOLD = 48;

  let start: { x: number; y: number } | null = null;
  let slide = $state<{ x: number; y: number } | null>(null);
  let slid = false;
  let cancelCircle = $state<HTMLElement>();

  let speechReady = $state(false);
  let recognition = $state<Dictation | null>(null);
  let speechStatus = $state<{ lang: string; local: boolean } | null>(null);
  let speechHint = $state('');
  let keepKeyboard = false;

  $effect(() => {
    if (!speechHint) return;
    const timer = setTimeout(() => (speechHint = ''), 5000);
    return () => clearTimeout(timer);
  });

  function stayFocused() {
    if (recognition && keepKeyboard) input.focus();
  }

  $effect(() => {
    canDictate().then((ready) => (speechReady = ready));
  });

  async function toggleDictation(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
    droplet(event.currentTarget);
    if (recognition) {
      recognition.stop();
      recognition = null;
      speechStatus = null;
      return;
    }

    speechHint = '';
    keepKeyboard = document.activeElement === input;
    const before = title.trim() ? `${title.trim()} ` : '';
    recognition = await dictate(
      (text) => (title = before + text),
      (error) => {
        recognition = null;
        speechStatus = null;
        if (error === 'no-language') speechReady = false;
        if (error === 'try again') speechHint = 'try again';
      },
      (lang, local) => (speechStatus = { lang, local })
    );
  }

  const fraction = $derived(
    slide ? Math.min(1, Math.max(0, (viewHeight - GRACE - slide.y) / (viewHeight - GRACE * 2))) : 0
  );
  const cancel = $derived(slide !== null && slide.x < viewWidth * 0.3);

  function slideStart(event: PointerEvent) {
    start = { x: event.clientX, y: event.clientY };
    slid = false;
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
  }

  function slideMove(event: PointerEvent) {
    if (!start) return;
    if (!slide && Math.hypot(event.clientX - start.x, event.clientY - start.y) < THRESHOLD) return;
    if (!slide) input.blur();
    slide = { x: event.clientX, y: event.clientY };
  }

  function slideEnd() {
    if (slide) {
      slid = true;
      if (cancel && cancelCircle) droplet(cancelCircle);
      if (!cancel) send();
      input.focus();
    }
    start = null;
    slide = null;
  }

  function sendClick(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
    if (!slid) return droplet(event.currentTarget);
    event.preventDefault();
    slid = false;
  }

  const inboxCount = 0;
  const shownCount = $derived(Math.min(inboxCount, 99));
  const hasText = $derived(title.trim() !== '');

  function keepFocus(event: PointerEvent) {
    if (event.target instanceof Element && event.target.closest('button')) {
      event.preventDefault();
    }
  }

  function send() {
    title = '';
  }

  // the keyboard's send key: sends when there is text, otherwise closes the keyboard
  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (hasText) send();
    else input.blur();
  }
</script>

<form onsubmit={submit} onpointerdown={keepFocus}>
  <button
    type={hasText ? 'submit' : 'button'}
    class="chip inbox"
    class:ready={hasText}
    aria-label={hasText ? 'add to inbox' : `inbox, ${inboxCount} tasks`}
    onclick={(event) => droplet(event.currentTarget)}
  >
    <Inbox size={20} strokeWidth={1.5} aria-hidden="true" />
    <span class="count">
      {#if hasText}
        <Undo size={16} strokeWidth={2} aria-hidden="true" />
      {:else}
        <span class="number">{shownCount}</span>
      {/if}
    </span>
  </button>

  <div class="field">
    <!-- a big "+" while empty; drawn apart from the input, so the cursor keeps its normal size -->
    {#if !title}
      <span class="plus" aria-hidden="true">+</span>
    {/if}
    <input
      bind:this={input}
      onblur={stayFocused}
      bind:value={title}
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
  form {
    position: relative;
    grid-area: input;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
  }

  .inbox {
    background: color-mix(in srgb, var(--glass) 25%, transparent); /* same as the tabbar pills */
    font-size: 0.85rem;
    line-height: 1;
  }

  .count {
    display: grid;
    place-items: center;
    width: max(2ch, 1rem);
  }

  .number {
    text-box: trim-both cap alphabetic;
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

  .plus {
    position: absolute;
    left: 0.75rem;
    top: 50%;
    translate: 0 -50%;
    color: var(--text-muted);
    font-size: 1.9rem;
    font-weight: var(--weight-light);
    line-height: 1;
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
    touch-action: none;
    width: 2.75rem;
    border-radius: 999px;
    background: var(--accent);
    color: var(--surface);
  }

  @media (min-width: 768px) {
    form {
      width: min(100%, 40rem);
      justify-self: center;
      padding-bottom: calc(var(--space-3) + env(safe-area-inset-bottom));
    }
  }
</style>
