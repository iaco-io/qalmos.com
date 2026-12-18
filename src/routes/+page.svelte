<script lang="ts">
  import { resolve } from '$app/paths'
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import { hasData } from '#lib/data.svelte.ts'
  import { keep, read } from '#lib/stored.ts'

  // the welcome only greets a fresh start; with data saved, go straight to the agenda
  let fresh = $state(false)
  let leaving = $state(false)

  // the ball swells to fill the screen, then the agenda opens
  function begin(event: MouseEvent) {
    event.preventDefault()
    if (leaving) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return void open()
    leaving = true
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

<!-- the first page: a calm welcome; a tap anywhere opens the agenda -->
<a class="welcome" class:fresh class:leaving href={resolve('/agenda')} onclick={begin}>
  <span class="breath" aria-hidden="true" onanimationend={(event) => event.animationName.endsWith('swell') && open()}
  ></span>
  <span class="name">qalm⦿s</span>
  <span class="tagline">living life, one breath at a time</span>
  <span class="hint">tap to begin</span>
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

  .hint {
    position: absolute;
    bottom: calc(env(safe-area-inset-bottom) + 3rem);
    color: color-mix(in srgb, var(--text-muted) 70%, transparent);
    font-size: 0.8rem;
    font-weight: var(--weight-light);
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
    .breath {
      animation: none;
    }
  }
</style>
