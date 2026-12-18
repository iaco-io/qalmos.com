<script lang="ts">
  import { resolve } from '$app/paths'
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import { hasData } from '#lib/data.svelte.ts'
  import { keep, read } from '#lib/stored.ts'
  import { droplet } from '#lib/droplet.ts'
  import {
    CalendarDays,
    Feather,
    Heart,
    NotebookPen,
    PawPrint,
    Pointer,
    ShieldCheck,
    Timer,
    Wind
  } from '@lucide/svelte'

  // the welcome only greets a fresh start; with data saved, go straight to the agenda
  let fresh = $state(false)
  let leaving = $state(false)

  // after the welcome, a few pages: what qalmos is for, what it has, what it holds to (few, short words)
  const PAGES = [
    {
      title: 'mission',
      lines: [
        { icon: Wind, text: 'a calm place for your days' },
        { icon: Feather, text: 'less noise, more life' }
      ]
    },
    {
      title: 'features',
      lines: [
        { icon: CalendarDays, text: 'plan your days' },
        { icon: NotebookPen, text: 'keep your notes' },
        { icon: Timer, text: 'time what matters' },
        { icon: PawPrint, text: 'care for a small friend' }
      ]
    },
    {
      title: 'values',
      lines: [
        { icon: ShieldCheck, text: 'private: it stays with you' },
        { icon: Heart, text: 'kind: no ads, no rush' },
        { icon: Feather, text: 'simple: only what you need' }
      ]
    }
  ]
  let step = $state(0) // 0: the welcome; then the pages

  // a tap: the ball swells to fill the screen, then the next page shows (after the last, the agenda)
  function begin(event: MouseEvent) {
    event.preventDefault()
    if (leaving) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return next()
    leaving = true
  }

  // the hand's tap: once it has leaned in (40% into its 2.4 s), a droplet at its fingertip, as buttons have
  const LEANED = 0.4 * 2400 // ms
  let tip = $state<HTMLElement>()
  const tapped = () => setTimeout(() => tip && droplet(tip), LEANED)

  function next() {
    leaving = false
    if (step < PAGES.length) step++
    else open()
  }

  // once begun, it's remembered: the next openings skip the welcome without waiting for the database
  const STARTED = 'qalmos-started'
  const started = () => read(STARTED) === '1'

  const open = () => {
    keep(STARTED, '1') // if it can't be kept, the welcome checks the database next time
    goto(resolve('/agenda'), { replaceState: true })
  }

  // if the check fails or takes too long (the database didn't open), greet anyway.
  // asked for again (?welcome, from the settings), it greets whatever is saved
  $effect(() => {
    if (page.url.searchParams.has('welcome')) return void (fresh = true)
    if (started()) return void open()
    const fallback = setTimeout(() => (fresh = true), 1500)
    hasData()
      .then((saved) => {
        if (saved) open()
        else fresh = true
      })
      .catch(() => (fresh = true))
      .finally(() => clearTimeout(fallback))
    return () => clearTimeout(fallback)
  })
</script>

<!-- the first page: a calm welcome, then a few pages; a tap anywhere goes on (at the end, to the agenda) -->
<a class="welcome" class:fresh class:leaving href={resolve('/agenda')} onclick={begin}>
  {#key step}
    <span
      class="breath"
      class:small={step > 0}
      aria-hidden="true"
      onanimationend={(event) => event.animationName.endsWith('swell') && next()}
    ></span>
    {#if step === 0}
      <span class="name">qalm⦿s</span>
      <span class="tagline">living life, one breath at a time</span>
    {:else}
      {@const page = PAGES[step - 1]}
      <span class="title">{page.title}</span>
      <span class="lines">
        {#each page.lines as line (line.text)}
          <span class="line"><line.icon size={20} strokeWidth={1.5} aria-hidden="true" />{line.text}</span>
        {/each}
      </span>
    {/if}
  {/key}
  <!-- a hand taps, again and again: tap to go on -->
  <span class="hand" aria-label="tap to go on" onanimationstart={tapped} onanimationiteration={tapped}>
    <Pointer size={28} strokeWidth={1.25} />
    <span class="tip" bind:this={tip}></span>
  </span>
</a>

<style>
  .welcome {
    position: fixed;
    inset: 0;
    z-index: 5;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
    background: var(--bg);
    color: var(--text);
    text-decoration: none;
  }

  /* blank until it's known whether there is data, so nothing flashes by */
  .welcome > * {
    opacity: 0;
    transition: opacity 0.6s;
  }

  .fresh > * {
    opacity: 1;
  }

  /* the ball's breathing animates its opacity, which would show it anyway */
  .welcome:not(.fresh) .breath {
    visibility: hidden;
  }

  /* a soft circle that slowly breathes in and out */
  .breath {
    width: 7rem;
    height: 7rem;
    margin-bottom: var(--space-3);
    border-radius: 50%;
    background: radial-gradient(
      circle,
      color-mix(in srgb, var(--accent) 80%, transparent),
      color-mix(in srgb, var(--accent) 35%, transparent) 55%,
      transparent 72%
    );
    animation: breathe 8s ease-in-out infinite;
  }

  .name {
    font-size: 2.5rem;
    font-weight: 200;
    letter-spacing: 0.02em;
  }

  .tagline {
    color: var(--text-muted);
    font-weight: var(--weight-light);
  }

  /* the pages after the welcome: a title, then a few lines, each with its icon */
  .breath.small {
    width: 4rem;
    height: 4rem;
  }

  .title {
    font-size: 1.6rem;
    font-weight: 200;
    letter-spacing: 0.02em;
  }

  .lines {
    display: grid;
    gap: var(--space-3);
    margin-top: var(--space-2);
  }

  .line {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    color: var(--text-muted);
    font-weight: var(--weight-light);
  }

  .line :global(svg) {
    flex: none;
    color: var(--accent);
  }

  /* the hand: it leans in (0° to -30°) and taps (a droplet at its fingertip), then rests */
  .hand {
    position: absolute;
    bottom: calc(env(safe-area-inset-bottom) + 2.5rem);
    width: 28px;
    height: 28px;
    color: color-mix(in srgb, var(--text-muted) 70%, var(--text)); /* a light grey, solid */
  }

  .hand :global(svg) {
    transform-origin: 50% 92%;
    animation: tap 2.4s ease-in-out infinite;
  }

  /* where the fingertip is, leaned in: a small round spot (unseen) its droplet rings */
  .tip {
    position: absolute;
    top: 3px;
    left: -7px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
  }

  @keyframes tap {
    0%,
    15% {
      rotate: 0deg;
    }
    40%,
    55% {
      rotate: -30deg;
    }
    80%,
    100% {
      rotate: 0deg;
    }
  }

  /* leaving: the words fade, the ball grows past the screen's edges */
  .leaving > :not(.breath) {
    opacity: 0;
    transition: opacity 0.3s;
  }

  .leaving .breath {
    animation: swell 0.8s cubic-bezier(0.6, 0, 0.4, 1) forwards;
  }

  @keyframes swell {
    from {
      scale: 1;
      opacity: 1;
    }
    60% {
      opacity: 1;
    }
    to {
      scale: 18;
      opacity: 0; /* blooms over the screen and dissolves into the agenda */
    }
  }

  @keyframes breathe {
    0%,
    100% {
      scale: 0.8;
      opacity: 0.75;
    }
    50% {
      scale: 1.15;
      opacity: 1;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .breath,
    .hand :global(svg) {
      animation: none;
    }
  }
</style>
