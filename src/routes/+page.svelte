<script lang="ts">
  import { resolve } from '$app/paths'
  import { goto, pushState } from '$app/navigation'
  import { page } from '$app/state'
  import { hasData } from '#lib/data.svelte.ts'
  import { home, welcomed, welcomeDone } from '#lib/welcome.ts'
  import { droplet } from '#lib/droplet.ts'
  import Turtle from '#lib/icons/Turtle.svelte'
  import {
    CalendarCheck,
    HandHeart,
    HeartHandshake,
    HeartPulse,
    Pointer,
    ShieldCheck,
    Sprout,
    Timer,
    Wind
  } from '@lucide/svelte'

  // the welcome only greets a fresh start; with data saved, go straight to the agenda
  let fresh = $state(false)
  let leaving = $state(false)

  // after the welcome, a few pages: why qalmos, what it has, what it holds to (few, short words)
  const PAGES = [
    {
      title: 'welcome',
      lines: [
        { icon: Wind, text: 'reclaim your time & health' },
        { icon: HandHeart, text: 'we are here for you' }
      ]
    },
    {
      title: 'healthier days',
      lines: [
        { icon: CalendarCheck, text: 'plan: tasks, notes, calendar' },
        { icon: HeartPulse, text: 'health: sleep, nutrition, exercise' },
        { icon: Timer, text: 'track: timers, health records' },
        { icon: Turtle, text: 'cozy: your companion' }
      ]
    },
    {
      title: 'we value life, and you',
      lines: [
        { icon: ShieldCheck, text: 'privacy: all encrypted, no tracking' },
        { icon: HeartHandshake, text: 'respect: no ads, no addiction' },
        { icon: Sprout, text: 'care: we want you to succeed' }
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

  // once gone through, it's remembered: the next openings skip it without waiting for the database
  const open = () => {
    welcomeDone() // if it can't be kept, the welcome checks the database next time
    goto(resolve(home()), { replaceState: true })
  }

  // asked for again (from the settings), it greets at every start until its pages are done.
  // if the database check fails or takes too long (it didn't open), it greets anyway
  $effect(() => {
    if (welcomed() === 'again') return void (fresh = true)
    if (welcomed() === 'done') return void open()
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

  // the welcome is gone through, not swiped back from: it keeps a step of its own in the history, which the
  // browser's back (the edge swipe too) takes away, and it puts it back, so back stays here
  // (only while it shows: left at once, the step would stay under the agenda, and back would land on it, an
  // agenda without its bars)
  $effect(() => {
    if (fresh && !page.state.welcome) pushState('', { welcome: true })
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
    <Pointer size={24} strokeWidth={1.25} />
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
    animation: breathe 6s infinite;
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
    width: 24px;
    height: 24px;
    color: color-mix(in srgb, var(--text-muted) 50%, var(--bg)); /* a soft grey, solid */
  }

  .hand :global(svg) {
    transform-origin: 50% 92%;
    animation: tap 2.4s ease-in-out infinite;
  }

  /* where the fingertip is, leaned in: a small round spot (unseen) its droplet rings */
  .tip {
    position: absolute;
    top: 2px;
    left: -6px;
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

  /* as a breath: in (2.4 s), held a moment, out slower (2.8 s), a short rest */
  @keyframes breathe {
    0% {
      scale: 0.8;
      opacity: 0.75;
      animation-timing-function: cubic-bezier(0.3, 0, 0.3, 1);
    }
    40% {
      scale: 1.15;
      opacity: 1;
    }
    47% {
      scale: 1.15;
      opacity: 1;
      animation-timing-function: cubic-bezier(0.45, 0, 0.4, 1);
    }
    93%,
    100% {
      scale: 0.8;
      opacity: 0.75;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .breath,
    .hand :global(svg) {
      animation: none;
    }
  }
</style>
