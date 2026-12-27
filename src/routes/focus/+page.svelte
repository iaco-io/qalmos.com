<script lang="ts" module>
  // the night it sits in, drawn once: pixel stars, two rows of pixel hills, a few flowers on the front one
  // (a small seeded random, so it's the same night every time)
  function random(seed: number) {
    return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  }

  const WIDE = 125 // the scene's pixels across (each a few screen pixels)
  const TALL = 60

  const sky = random(7)
  const STARS = Array.from({ length: 28 }, () => ({
    x: sky() * 100,
    y: sky() * 38,
    size: sky() < 0.75 ? 2 : 3,
    dim: [0.25, 0.4, 0.6][Math.floor(sky() * 3)],
    twinkle: sky() < 0.3 // a few twinkle, slowly
  }))

  // a hill's top, as columns of 2 pixels, wandering around a height
  function hill(seed: number, height: number, wander: number) {
    const next = random(seed)
    let top = height
    return Array.from({ length: WIDE / 2 + 1 }, (_, column) => {
      top = Math.max(height - wander, Math.min(height + wander, top + [-2, 0, 0, 2][Math.floor(next() * 4)]))
      return { x: column * 2, top }
    })
  }
  const BACK = hill(3, 22, 10)
  const FRONT = hill(9, 34, 6)

  // pixel drawings, as rows of "#" (and "o" for a second shade); each "#" a pixel of the scene
  const pixels = (rows: string[], at: [number, number]) =>
    rows.flatMap((row, y) =>
      [...row].flatMap((cell, x) => (cell === ' ' ? [] : [{ x: at[0] + x, y: at[1] + y, shade: cell === 'o' }]))
    )
  const SUN = pixels(
    [
      '    #   #    ',
      ' #         # ',
      '    #####    ',
      '   #ooooo#   ',
      '  #ooooooo#  ',
      '# #ooooooo# #',
      '  #ooooooo#  ',
      '   #ooooo#   ',
      '    #####    ',
      ' #         # ',
      '    #   #    '
    ],
    [104, 6]
  )
  const MOON = pixels(['  ####  ', ' ###    ', '###     ', '###     ', '###     ', ' ###    ', '  ####  '], [108, 8])
  // a cloud: round puffs on a flat base, its underside a shade darker; a big one and a small one
  const BIG = [
    '         ####         ',
    '   ###  ######        ',
    '  ##############  ##  ',
    ' #################### ',
    '######################',
    '######################',
    ' oooooooooooooooooooo ',
    '   oooooooooooooooo   '
  ]
  const SMALL = [
    '     ####     ',
    '  ## ######   ',
    ' ############ ',
    '##############',
    ' oooooooooooo ',
    '   oooooooo   '
  ]
  // two clouds, drifting slowly
  const CLOUDS = [
    { shape: BIG, at: [10, 18] as [number, number], drift: 26 },
    { shape: SMALL, at: [70, 30] as [number, number], drift: 34 }
  ].map(({ shape, at, drift }) => ({ drift, pixels: pixels(shape, at) }))

  // the drizzle, over the whole page: drops starting anywhere across (some past the right edge, as they fall
  // leftwards) in the upper sky, each at its own pace
  const sprinkle = random(21)
  const DROPS = Array.from({ length: 34 }, () => ({
    x: sprinkle() * 115, // % across
    y: sprinkle() * 30, // % down
    delay: sprinkle() * 4,
    time: 3.2 + sprinkle() * 1.6
  }))

  // the flowers: where (on the front hill, clear of the pet) and their petals' color
  const PETALS = ['#f0a0c8', '#ecece0', '#a88cf7', '#f0a35c', '#8adbe9']
  // (just under the hill's top, so they stand on it, above where the menu bar covers it)
  const FLOWERS = [14, 31, 41, 63, 78, 120].map((x, index) => {
    const top = Math.max(...FRONT.filter((column) => Math.abs(column.x - x) <= 2).map((column) => column.top))
    return { x, y: Math.min(top + 2 + (index % 3), 35), petal: PETALS[index % PETALS.length] }
  })
</script>

<script lang="ts">
  import { Wind } from '@lucide/svelte'
  import { on } from 'svelte/events'
  import {
    focusEntries,
    leaveFocus,
    notebooks,
    reorderFocus,
    toggleArchived,
    trash,
    type Entry
  } from '#lib/data.svelte.ts'
  import { lifting, Reorder } from '#lib/reorder.svelte.ts'
  import { openEntry } from '#lib/components/Editor.svelte'

  // the entries in focus: the first, "now", in the middle of the screen; the rest under it
  const focused = focusEntries()
  // a long press lifts one, to move it up or down (its place in focus)
  const moving = new Reorder(
    () => focused.rows,
    (rows) => reorderFocus(rows),
    { toss: (row, where) => (where === 'trash' ? trash(row) : toggleArchived(row)) }
  )
  // the entries come in once, as the page opens; after that (moved by hand, say) they just are there
  const ENTERED = 2000 // ms: the last one has come in
  let entered = $state(false)
  $effect(() => {
    const timer = setTimeout(() => (entered = true), ENTERED)
    return () => clearTimeout(timer)
  })
  const books = notebooks()
  const isNote = (entry: Entry) => books.rows.some((book) => book.id === entry.folder)

  // sliding an entry away: a task is done, and out of focus; a note is only out of focus
  const AWAY = 96 // px
  let sliding = $state<{ id: string; dx: number } | null>(null)
  function slide(entry: Entry) {
    return (row: HTMLElement) => {
      let from: { x: number; y: number; id: number } | null = null
      let moved = false
      const offs = [
        on(row, 'pointerdown', (event) => {
          from = { x: event.clientX, y: event.clientY, id: event.pointerId }
          moved = false
        }),
        on(row, 'pointermove', (event) => {
          if (!from || event.pointerId !== from.id) return
          if (lifting.id) return void ((from = null), (sliding = null)) // being moved, not slid
          const dx = event.clientX - from.x
          if (!moved && Math.abs(dx) < 8) return
          if (!moved) row.setPointerCapture(event.pointerId)
          moved = true
          sliding = { id: entry.id, dx }
        }),
        on(row, 'pointerup', () => {
          if (!from || lifting.id) return void (from = null)
          from = null
          const dx = sliding?.dx ?? 0
          sliding = null
          if (!moved) return openEntry(entry) // a tap opens it
          if (Math.abs(dx) >= AWAY) leaveFocus(entry, !isNote(entry))
        }),
        on(row, 'pointercancel', () => ((from = null), (sliding = null)))
      ]
      return () => offs.forEach((off) => off())
    }
  }

  // the pet: still; a tap sends up a heart and it bobs once; held, hearts stream up and it bobs fast
  const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const frames = Object.values(import.meta.glob<string>('../../lib/pet/idle-*.png', { eager: true, import: 'default' }))
  let frame = $state(0)
  let bobbing = $state<'once' | 'fast' | null>(null)
  let hearts = $state<{ id: number; drift: number }[]>([])
  let heartId = 0

  function heart() {
    hearts.push({ id: heartId++, drift: Math.round((Math.random() - 0.5) * 24) })
  }

  let holding: ReturnType<typeof setTimeout> | undefined
  let stream: ReturnType<typeof setInterval> | undefined
  let animating: ReturnType<typeof setInterval> | undefined
  let held = false

  function bob(how: 'once' | 'fast') {
    bobbing = how
    clearInterval(animating)
    animating = setInterval(() => (frame = (frame + 1) % frames.length), how === 'fast' ? 70 : 150)
    if (how === 'once') setTimeout(rest, 600)
  }
  function rest() {
    if (held) return
    bobbing = null
    clearInterval(animating)
    frame = 0
  }

  function press() {
    if (calm) return
    held = false
    holding = setTimeout(() => {
      held = true
      bob('fast')
      heart()
      stream = setInterval(heart, 160)
    }, 450)
  }
  function release() {
    clearTimeout(holding)
    if (!held) return
    held = false
    clearInterval(stream)
    rest()
  }
  function tap() {
    if (calm || bobbing === 'fast') return
    heart()
    bob('once')
  }
</script>

<div class="focus">
  <!-- the night: sky, stars, a glow behind "now", hills and flowers -->
  <div class="sky" aria-hidden="true">
    {#each STARS as star, index (index)}
      <i
        class:twinkle={star.twinkle}
        style:left="{star.x}%"
        style:top="{star.y}%"
        style:width="{star.size}px"
        style:height="{star.size}px"
        style:--dim={star.dim}
      ></i>
    {/each}
  </div>
  <div class="glow" aria-hidden="true"></div>
  <!-- the weather: by day a sun, by night a moon; clouds with a drizzle either way -->
  <svg class="weather" viewBox="0 0 {WIDE} 70" shape-rendering="crispEdges" aria-hidden="true">
    {#each SUN as pixel, index (index)}<rect
        class:sun={!pixel.shade}
        class:sunlit={pixel.shade}
        x={pixel.x}
        y={pixel.y}
        width="1"
        height="1"
      />{/each}
    {#each MOON as pixel, index (index)}<rect class="moon" x={pixel.x} y={pixel.y} width="1" height="1" />{/each}
    {#each CLOUDS as cloud, index (index)}
      <g class="cloud" style:--drift="{cloud.drift}s">
        {#each cloud.pixels as pixel, at (at)}<rect
            class:puff={!pixel.shade}
            class:under={pixel.shade}
            x={pixel.x}
            y={pixel.y}
            width="1"
            height="1"
          />{/each}
      </g>
    {/each}
  </svg>
  <svg class="hills" viewBox="0 0 {WIDE} {TALL}" shape-rendering="crispEdges" aria-hidden="true">
    {#each BACK as column (column.x)}<rect class="back" x={column.x} y={column.top} width="2" height={TALL} />{/each}
    {#each FRONT as column (column.x)}<rect class="front" x={column.x} y={column.top} width="2" height={TALL} />{/each}
    {#each FLOWERS as flower (flower.x)}
      <g fill={flower.petal}>
        <rect x={flower.x + 1} y={flower.y} width="1" height="1" />
        <rect x={flower.x} y={flower.y + 1} width="1" height="1" />
        <rect x={flower.x + 2} y={flower.y + 1} width="1" height="1" />
        <rect x={flower.x + 1} y={flower.y + 2} width="1" height="1" />
      </g>
      <rect class="middle" x={flower.x + 1} y={flower.y + 1} width="1" height="1" />
      <rect class="stem" x={flower.x + 1} y={flower.y + 3} width="1" height="1" />
    {/each}
  </svg>

  <!-- the drizzle, falling over everything (the entries too), touching nothing -->
  <div class="rain" aria-hidden="true">
    {#each DROPS as drop, index (index)}
      <i style:left="{drop.x}%" style:top="{drop.y}%" style:--delay="{drop.delay}s" style:--time="{drop.time}s"></i>
    {/each}
  </div>

  {#if focused.loaded && focused.rows.length === 0}
    <p class="empty" aria-label="nothing in focus"><Wind size={32} strokeWidth={1.25} /></p>
  {:else}
    <ul class="now" class:moving={moving.draft !== null} class:entered {@attach moving.attach}>
      {#each moving.rows as entry, index (entry.id)}
        <li
          data-id={entry.id}
          class:first={index === 0}
          style:--order={index}
          class:going={sliding?.id === entry.id && Math.abs(sliding.dx) >= AWAY}
          style:translate={sliding?.id === entry.id ? `${sliding.dx}px 0` : undefined}
          {@attach slide(entry)}
        >
          {entry.title}
        </li>
      {/each}
    </ul>
  {/if}

  <!-- the pet, alone, and the hearts it sends up -->
  <div class="pet">
    {#each hearts as one (one.id)}
      <svg
        class="heart"
        style:--drift="{one.drift}px"
        viewBox="0 0 7 6"
        shape-rendering="crispEdges"
        aria-hidden="true"
        onanimationend={() => (hearts = hearts.filter((other) => other.id !== one.id))}
      >
        <path d="M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z" />
      </svg>
    {/each}
    <button
      type="button"
      class="capybara"
      class:once={bobbing === 'once'}
      class:fast={bobbing === 'fast'}
      aria-label="pet"
      onclick={tap}
      onpointerdown={press}
      onpointerup={release}
      onpointerleave={release}
      onpointercancel={release}
      oncontextmenu={(event) => event.preventDefault()}
    >
      <img src={frames[frame]} alt="" draggable="false" />
    </button>
  </div>
</div>

<style>
  .focus {
    --top: light-dark(#e9f3ef, #070b0a);
    --bottom: light-dark(#cfe6dc, #0b1f1a);
    --back-hill: light-dark(#a9d3c2, #0f2a24);
    --front-hill: light-dark(#8cc4ad, #123a31);
    --pixel: calc(100cqw / 125); /* one of the scene's pixels (it's 125 across) */
    position: absolute; /* the whole page, under the menu bar too (as care: its pane holds it, unscrolled) */
    inset: 0;
    overflow: hidden;
    container-type: size;
    /* from the page's own colour at the very top (no edge where the page above it ends), into the sky */
    background: linear-gradient(
      var(--bg),
      var(--top) 12%,
      color-mix(in srgb, var(--top) 55%, var(--bottom)) 45%,
      var(--bottom)
    );
    user-select: none;
    -webkit-user-select: none;
  }

  :global(main:has(.focus)) {
    overflow: clip;
  }

  :global(.content:has(> .focus)) {
    position: relative;
  }

  /* the menu bar: see-through here, its icons over the hills */
  :global(body:has(.focus) nav::before) {
    background: none;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }

  .sky {
    position: absolute;
    inset: 0 0 40%;
  }

  .sky i {
    position: absolute;
    background: light-dark(transparent, #cfe9e1); /* stars by night only */
    opacity: var(--dim);
  }

  .sky i.twinkle {
    animation: twinkle 5s ease-in-out infinite alternate;
  }

  @keyframes twinkle {
    to {
      opacity: calc(var(--dim) / 4);
    }
  }

  /* the weather, over the top of the sky */
  .weather {
    position: absolute;
    inset: 0 0 auto;
    width: 100%;
    height: auto;
  }

  .sun {
    fill: light-dark(#f0a35c, transparent);
  }

  .sunlit {
    fill: light-dark(#f5cf4a, transparent);
  }

  .moon {
    fill: light-dark(transparent, #e8ecd9);
  }

  .puff {
    fill: light-dark(#fdfefe, #2c403a);
  }

  .under {
    fill: light-dark(#bcd5cb, #22342f);
  }

  .cloud {
    animation: drift var(--drift) ease-in-out infinite alternate;
  }

  @keyframes drift {
    to {
      translate: 8px 0;
    }
  }

  /* the drizzle: a drop falls down the page, a little leftwards (leaning so), fading on the way to the hills */
  .rain {
    position: absolute;
    inset: 0;
    z-index: 1;
    pointer-events: none;
  }

  .rain i {
    position: absolute;
    width: 1px; /* a thin line, finer than the scene's pixels */
    height: calc(2.5 * var(--pixel));
    background: light-dark(#7fb2e5, #6f97b5);
    opacity: 0;
    rotate: 10deg;
    animation: fall var(--time) linear var(--delay) infinite;
  }

  @keyframes fall {
    0% {
      translate: 0 0;
      opacity: 0.8;
    }
    85% {
      opacity: 0.5;
    }
    100% {
      translate: calc(-0.176 * 70cqh) 70cqh; /* 10° from straight down */
      opacity: 0;
    }
  }

  /* a soft glow behind "now" */
  .glow {
    position: absolute;
    inset: 28% -10% auto;
    height: 40%;
    background: radial-gradient(closest-side, color-mix(in srgb, var(--accent) 16%, transparent), transparent);
  }

  /* in front of the entries (they go behind it), the pet in front of it */
  .hills {
    position: absolute;
    z-index: 1;
    inset: auto 0 0;
    width: 100%;
    height: auto;
    image-rendering: pixelated;
  }

  .back {
    fill: var(--back-hill);
  }

  .front {
    fill: var(--front-hill);
  }

  .middle {
    fill: #f5cf4a;
  }

  .stem {
    fill: light-dark(#4b9a6a, #2f6b4f);
  }

  /* the entries: "now" with its middle near the screen's, the rest under it */
  /* the first starts near the middle; too many to fit, they scroll: up into the sky (fading out), and down
     behind the grass (they come out from behind it, and the last one can rise above it); across the whole width
     (an entry slid away goes out of sight at the edge) */
  .now {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    right: 0;
    display: grid;
    align-content: start;
    gap: 0.375rem;
    margin: 0;
    padding: calc(46cqh - 2.5rem) var(--space-5, 1.75rem) calc((60 - 12) * var(--pixel) + 1rem)
      /* (the back hill's highest) */;
    list-style: none;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
    --fade: linear-gradient(transparent calc(env(safe-area-inset-top) + 2rem), black 30%);
    -webkit-mask-image: var(--fade);
    mask-image: var(--fade);
  }

  .now::-webkit-scrollbar {
    display: none;
  }

  li {
    padding: 0.875rem 1.25rem;
    border-radius: 1.125rem;
    color: var(--text-muted);
    font-size: 0.95rem;
    line-height: 1.35;
    text-align: center;
    text-wrap: balance;
    overflow-wrap: anywhere;
    touch-action: pan-y;
    cursor: pointer;
    transition:
      translate 0.2s,
      opacity 0.2s;
  }

  li.first {
    margin-bottom: 0.75rem;
    padding: 1.625rem 1.5rem;
    background: color-mix(in srgb, var(--accent) 12%, var(--surface));
    color: var(--text);
    font-size: 1.2rem;
  }

  li[style*='translate'] {
    transition: none;
  }

  /* slid far enough: let go, and it's away */
  li.going {
    opacity: 0.5;
  }

  .empty {
    position: absolute;
    top: 42%;
    left: 0;
    right: 0;
    margin: 0;
    color: var(--text-muted);
    text-align: center;
    opacity: 0.6;
  }

  /* the pet, on the right, standing on the front hill, above the menu bar */
  .pet {
    position: absolute;
    z-index: 2;
    right: 1.75rem;
    bottom: calc(var(--menu-height, 4.5rem) + env(safe-area-inset-bottom));
    width: 5rem;
  }

  .capybara {
    display: block;
    width: 100%;
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;
    -webkit-touch-callout: none;
  }

  .capybara img {
    display: block;
    width: 100%;
    image-rendering: pixelated;
    pointer-events: none;
  }

  .capybara.once {
    animation: bob 0.3s ease-in-out 2;
  }

  .capybara.fast {
    animation: bob 0.16s ease-in-out infinite;
  }

  @keyframes bob {
    50% {
      translate: 0 -6px;
    }
  }

  /* a heart: up from the pet, drifting a little, fading away */
  .heart {
    position: absolute;
    left: 35%;
    bottom: 80%;
    width: 1.3rem;
    fill: #e57399;
    animation: rise 1.6s ease-out forwards;
    pointer-events: none;
  }

  @keyframes rise {
    from {
      translate: 0 0;
      opacity: 0.95;
    }
    to {
      translate: var(--drift) -7rem;
      opacity: 0;
    }
  }

  /* coming in: everything appears gently, the sky first, then "now" and the rest one by one, then the pet */
  .sky,
  .weather,
  .glow,
  .hills,
  .empty {
    animation: appear 1.2s ease-out backwards;
  }

  li {
    animation: appear 0.8s ease-out backwards;
    animation-delay: calc(0.25s + var(--order) * 0.12s);
  }

  .pet {
    animation: appear 0.8s ease-out 0.9s backwards;
  }

  /* moved in the page, an entry would come in again: not while moving them, nor once they all came in */
  .now.moving li,
  .now.entered li {
    animation: none;
  }

  @keyframes appear {
    from {
      opacity: 0;
      translate: 0 0.5rem;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .sky i.twinkle,
    .cloud {
      animation: none;
    }

    .rain {
      display: none;
    }

    .sky,
    .glow,
    .hills,
    .empty,
    li,
    .pet {
      animation-name: fade;
    }

    @keyframes fade {
      from {
        opacity: 0;
      }
    }
  }
</style>
