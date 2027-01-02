<script lang="ts">
  import {
    Carrot,
    Bean,
    Brain,
    Bubbles,
    Check,
    X,
    Droplet,
    Droplets,
    Flame,
    Gift,
    GlassWater,
    Hexagon,
    Icon,
    Map,
    Minimize,
    MoonStar,
    Pencil,
    Plus,
    Ruler,
    Sunrise,
    Toilet,
    Wheat
  } from '@lucide/svelte'
  import { strawberry } from '@lucide/lab'
  import type { Snippet } from 'svelte'
  import PetSide from '#lib/components/PetSide.svelte'
  import Muscle from '#lib/icons/Muscle.svelte'
  import { feed } from '#lib/pet.svelte.ts'
  import Sleep from '#lib/icons/Sleep.svelte'
  import { droplet } from '#lib/droplet.ts'

  // on top, the pet as on the agenda (without its chips, the day's number, nor its line: the ground spans
  // the buttons too), centred: gifts, food and a bath on its left, its
  // plan on its right
  // (as in niice; they do nothing yet)
  const LEFT = [
    { label: 'gifts', icon: Gift, tint: '#e0b43a' },
    { label: 'food', icon: strawberry, tint: '#e0565b' },
    { label: 'bath', icon: Bubbles, tint: '#4f9be0' }
  ]
  // today, as in niice (sample numbers for now): each a ring filling up to its goal; a tap adds one
  const NUTRIENTS = [
    { icon: Flame, value: 7.9, goal: 8.5, unit: 'MJ' },
    { icon: Wheat, value: 59, goal: 38, unit: 'g' },
    { icon: Hexagon, value: 362, goal: 410, unit: 'g' },
    { icon: Bean, value: 65, goal: 103, unit: 'g' },
    { icon: Droplet, value: 46, goal: 57, unit: 'g' }
  ]

  // sleep and exercise (minutes; sample values, a tap shows the next): the ring fills up to the goal, and
  // what's past it goes round again, darker, on top; too little or too much turns it red
  const SLEPT = [362, 462, 518, 584]
  const MOVED = [0, 58, 125]
  const pick = (values: number[]) => Math.floor(Math.random() * values.length)
  let slept = $state(pick(SLEPT))
  let moved = $state(pick(MOVED))
  const clock = (minutes: number) =>
    `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
  // right within [from, to]: a check under its icon; too much (or too little sleep): a red x
  const ring = (minutes: number, goal: number, [from, to]: [number, number], tint: string, lowIsBad = false) => ({
    value: clock(minutes),
    good: minutes >= from && minutes <= to,
    bad: minutes > to || (lowIsBad && minutes < from),
    tint,
    done: Math.min(minutes / goal, 1),
    more: Math.min(Math.max(minutes / goal - 1, 0), 1)
  })
  const sleep = $derived(ring(SLEPT[slept], 8 * 60, [7 * 60, 9 * 60], 'var(--purple)', true))
  // the mind (minutes of calm, sample values too): its ring full at 20 minutes; 20 or more, a check; less, an x
  const CALMED = [16, 63, 160]
  let calmed = $state(pick(CALMED))
  const mind = $derived(ring(CALMED[calmed], 20, [20, Infinity], '#e879b0', true))
  const exercise = $derived(ring(MOVED[moved], 60, [45, 120], 'var(--green)'))
  // water (ℓ; sample values too, a tap shows the next): right within 1.5 to 2.5, the goal 2
  const DRUNK = [0, 1.6, 2.6]
  let drunk = $state(pick(DRUNK))
  const water = $derived.by(() => {
    const litres = DRUNK[drunk]
    return {
      value: `${litres} ℓ`,
      good: litres >= 1.5 && litres <= 2.5,
      bad: litres > 2.5,
      tint: 'var(--blue)',
      done: Math.min(litres / 2, 1),
      more: Math.max(litres / 2 - 1, 0)
    }
  })

  const TRACKS = [
    { label: 'toilet', icon: Toilet, tint: '#d39a68' },
    {
      label: 'urine',
      icon: Droplets,
      tint: 'light-dark(#e3ac00, color-mix(in srgb, var(--yellow) 60%, var(--text-muted)))' // deeper in light, softer in dark
    },
    { label: 'weight', icon: Minimize, tint: 'var(--red)' },
    { label: 'measures', icon: Ruler, tint: 'var(--text-muted)' }
  ]
  const ROUTINES = [
    {
      label: 'morning',
      icon: Sunrise,
      tint: 'var(--orange)',
      items: [
        ['sunscreen 50+', true],
        ['water 400 mℓ', true]
      ]
    },
    {
      label: 'night',
      icon: MoonStar,
      tint: 'var(--purple)',
      items: [
        ['tretinoin', false],
        ['minoxidil', false],
        ['moisturiser', false]
      ]
    }
  ] as const
  // by the clock, kept fresh: in the day (from 06:30), + the time till 21:30; in the night, zzz and the time till 06:30
  // (hh:mm, rounded up)
  const SUNRISE = 6 * 60 + 30 // minutes into the day
  const NIGHT = 21 * 60 + 30
  let clockNow = $state(new Date())
  $effect(() => {
    const timer = setInterval(() => (clockNow = new Date()), 10_000)
    return () => clearInterval(timer)
  })
  const countdown = $derived.by(() => {
    const minutes = clockNow.getHours() * 60 + clockNow.getMinutes() + clockNow.getSeconds() / 60
    const night = minutes >= NIGHT || minutes < SUNRISE
    const left = Math.ceil((((night ? SUNRISE : NIGHT) - minutes + 24 * 60) % (24 * 60)) % (24 * 60))
    // and how much of the day (or night) that is, in percent (at most 99, two digits)
    const length = night ? SUNRISE + 24 * 60 - NIGHT : NIGHT - SUNRISE
    const percent = Math.min(99, Math.ceil((left / length) * 100))
    return { night, percent, time: clock(left), label: night ? 'till sunrise' : 'till night' }
  })

  // a tap ripples the button, or the circle in it (a ring, a round button, a checkbox) so the rest stays still
  const tap = (event: MouseEvent & { currentTarget: HTMLElement }) =>
    droplet(event.currentTarget.querySelector(':scope > .ring, :scope > .add, :scope > .box') ?? event.currentTarget)
</script>

<div class="care">
  <!-- how much is left till the night (or, at night, till sunrise), over the middle of the arc: PP% (HH:MM) -->
  <p class="until" aria-label="{countdown.percent}% {countdown.label} {countdown.time}">
    <span class="count">
      <span class="sign" aria-hidden="true">
        {#if countdown.night}<Sleep size={14} strokeWidth={1.7} />{:else}+{/if}
      </span>{countdown.percent}% ({countdown.time.slice(0, 2)}<span class="tick">:</span>{countdown.time.slice(3)})
    </span>
  </p>
  <div class="head">
    <div class="left">
      {#each LEFT as button (button.label)}
        <button
          type="button"
          class="icon tinted"
          aria-label={button.label}
          style:--tint={button.tint}
          onclick={(event) => {
            tap(event)
            if (button.label === 'food') feed() // a strawberry for the pet
          }}
        >
          <!-- lucide's own, or one of its lab's (an icon's shape, drawn by lucide's icon) -->
          {#if Array.isArray(button.icon)}
            <Icon iconNode={button.icon} size={18} strokeWidth={1.75} aria-hidden="true" />
          {:else}
            <button.icon size={18} strokeWidth={1.75} aria-hidden="true" />
          {/if}
        </button>
      {/each}
    </div>
    <div class="pet">
      <PetSide chips={false} day={false} line={false} snow />
      <!-- the day's arc over the pet: orange at sunrise, yellow at midday, purple at night -->
      <div class="sky">
        <!-- a true circle's arc: its radii undo the stretch (the box is about 240 by 88 px) -->
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="day">
              <stop offset="0" stop-color="var(--orange)" />
              <stop offset="0.5" stop-color="var(--yellow)" />
              <stop offset="1" stop-color="var(--purple)" />
            </linearGradient>
          </defs>
          <path d="M 14 61 A 55.3 150.7 0 0 1 86 61" />
        </svg>
        <button type="button" class="rise" aria-label="sunrise" onclick={tap}>
          <Sunrise size={16} strokeWidth={1.75} /><span class="time">06:30</span>
        </button>
        <button type="button" class="night" aria-label="night" onclick={tap}>
          <MoonStar size={16} strokeWidth={1.75} /><span class="time">21:30</span>
        </button>
      </div>
    </div>
    <button type="button" class="icon plan" onclick={tap}>
      <Map size={18} strokeWidth={1.75} aria-hidden="true" />
      <span class="label">plan</span>
    </button>
  </div>

  <!-- a ring: its track, filled up to done (0 to 1), and what's past the goal going round again over it -->
  {#snippet arcs(done: number, more = 0)}
    <svg class="arcs" viewBox="0 0 40 40" aria-hidden="true">
      <circle class="rail" cx="20" cy="20" r="18" />
      {#each [done, more] as part, i (i)}
        {#if part > 0}
          <circle
            class="arc"
            class:more={i > 0}
            cx="20"
            cy="20"
            r="18"
            pathLength="100"
            stroke-dasharray="{part * 100} 100"
          />
        {/if}
      {/each}
    </svg>
  {/snippet}

  <!-- the rest scrolls, under the pet (fading into it), which stands still -->
  <div class="below">
    <!-- food: its nutrients, each a ring, and the apple to add a meal; under them, each amount over its goal -->
    <section class="food" style:--tint="var(--orange)">
      <div class="card">
        <!-- the five rings, one button -->
        <button
          type="button"
          class="nutrients"
          aria-label="nutrients"
          onclick={(event) => droplet(event.currentTarget)}
        >
          {#each NUTRIENTS as n, i (i)}
            <span class="ring small">
              {@render arcs(Math.min(n.value / n.goal, 1))}
              <n.icon size={12} strokeWidth={2} /><span class="amount">{n.value}</span>
            </span>
          {/each}
        </button>
        <button type="button" class="add apple" aria-label="food" onclick={tap}>
          <Carrot size={20} strokeWidth={2} /><span class="plus"><Plus size={10} strokeWidth={3} /></span>
        </button>
      </div>
      <div class="amounts">
        {#each NUTRIENTS as n, i (i)}
          <span class="value" class:trail={n.unit === 'g'}>{n.goal}<small>{n.unit}</small></span>
        {/each}
      </div>
    </section>

    <!-- sleep, exercise, water, mind -->
    <section class="tracks">
      {#snippet big(
        label: string,
        track: { value: string; good: boolean; bad?: boolean; tint: string; done: number; more: number },
        icon: Snippet,
        next = () => {}
      )}
        <button
          type="button"
          class="track"
          aria-label={label}
          style:--tint={track.tint}
          onclick={(event) => {
            tap(event)
            next()
          }}
        >
          <span class="ring">
            {@render arcs(track.done, track.more)}
            {@render icon()}
            {#if track.good}<Check class="mark" size={14} strokeWidth={2.5} aria-label="good" />{/if}
            {#if track.bad}<X class="mark bad" size={14} strokeWidth={2.5} aria-label="not good" />{/if}
          </span>
          <span class="value">{track.value}</span>
        </button>
      {/snippet}
      {#snippet bed()}<Sleep size={22} strokeWidth={1.75} />{/snippet}
      {#snippet muscle()}<Muscle size={22} strokeWidth={1.75} />{/snippet}
      {#snippet glass()}<GlassWater size={22} strokeWidth={1.75} />{/snippet}
      {#snippet brain()}<Brain size={22} strokeWidth={1.75} />{/snippet}
      {@render big('sleep', sleep, bed, () => (slept = (slept + 1) % SLEPT.length))}
      {@render big('exercise', exercise, muscle, () => (moved = (moved + 1) % MOVED.length))}
      {@render big('water', water, glass, () => (drunk = (drunk + 1) % DRUNK.length))}
      {@render big('mind', mind, brain, () => (calmed = (calmed + 1) % CALMED.length))}
    </section>

    <!-- the rest of the body, smaller -->
    <section class="tracks rest">
      {#each TRACKS as track (track.label)}
        <button type="button" class="track" aria-label={track.label} style:--tint={track.tint} onclick={tap}>
          <span class="add">
            <track.icon size={20} strokeWidth={2} /><span class="plus"><Plus size={10} strokeWidth={3} /></span>
          </span>
        </button>
      {/each}
    </section>

    <!-- routines: a check each -->
    <section class="pair">
      {#each ROUTINES as routine (routine.label)}
        <div class="card routine" style:--tint={routine.tint}>
          <div class="routine-head">
            <!-- the icon is a button, and so is the pencil beside it: both ripple the icon -->
            <button type="button" class="add" aria-label="edit {routine.label}" onclick={tap}>
              <routine.icon size={18} strokeWidth={1.75} /><span class="edit">
                <Pencil size={10} strokeWidth={2} />
              </span>
            </button>
            <span class="value">{routine.items.filter(([, done]) => done).length}/{routine.items.length}</span>
          </div>
          {#each routine.items as [name, done] (name)}
            <button type="button" class="check" class:done onclick={tap}>
              <span class="box">
                {#if done}<Check size={12} strokeWidth={3} />{/if}
              </span>{name}
            </button>
          {/each}
        </div>
      {/each}
    </section>
  </div>
</div>

<style>
  /* at the top of the page (pages sit in its middle otherwise) */
  /* the page fills its slot: the pet up top stands still, the rest scrolls below it */
  :global(main:has(.care)) {
    overflow: clip;
  }

  :global(.content:has(> .care)) {
    position: relative;
  }

  .care {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    padding: max(0px, calc(var(--overlap-top) - var(--space-3))) var(--space-3) 0;
  }

  .below {
    flex: 1;
    min-height: 0; /* so it scrolls, not grows */
    display: grid;
    align-content: start;
    gap: var(--space-3);
    margin-inline: calc(-1 * var(--space-3)); /* scrolls edge to edge */
    padding: var(--space-3) var(--space-3) calc(var(--overlap) + var(--space-3)); /* the last row clear of the bars */
    overflow-y: auto;
    mask: linear-gradient(transparent, #000 var(--space-3)); /* fades under the pet */
  }

  /* each habit's own colour: soft behind it, full on its ring */
  .card {
    --chip-color: var(--tint);
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2);
    border: none;
    border-radius: 1.5rem;
    background: color-mix(in srgb, var(--tint) 10%, var(--surface));
    color: var(--text);
    font: inherit;
  }

  .add {
    display: grid;
    flex: none;
    place-items: center;
    width: 2.5rem;
    height: 2.5rem;
    border: none;
    border-radius: 50%;
    background: color-mix(in srgb, var(--tint) 22%, transparent);
    color: color-mix(in srgb, var(--tint), var(--text) 30%); /* stands out in light and dark */
  }

  /* the card and the amounts under it share their columns: five rings, then the apple */
  .food {
    display: grid;
    gap: 0.15rem;

    margin-inline: var(--space-3);
  }

  .food .card,
  .amounts {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    justify-items: center;
    gap: var(--space-2);
    padding-inline: var(--space-2);
  }

  .food .card {
    color: color-mix(in srgb, var(--tint) 70%, var(--text));
    border-radius: 999px; /* a pill: its ends round as the apple */
    padding-block: 0.3rem;
    background: color-mix(in srgb, var(--tint) 6%, var(--surface));
  }

  /* while pressed, a button (or the circle in it) lights up in its colour, as the chips do, over its own background */
  .care button:active:not(:has(> :is(.ring, .add, .box))),
  .care button:active > :is(.ring, .add, .box) {
    background-image: linear-gradient(
      color-mix(in srgb, var(--tint, var(--accent)) 14%, transparent),
      color-mix(in srgb, var(--tint, var(--accent)) 14%, transparent)
    );
  }

  /* the five rings' button: in the card's own five first columns */
  .nutrients {
    grid-column: span 5;
    display: grid;
    grid-template-columns: subgrid;
    justify-items: center;
    padding: 0;
    border: 0;
    border-radius: 999px;
    background: none;
    color: inherit;
    font: inherit;
  }

  /* the number and its unit centred together under the ring; a one-letter unit (g) trails after the
     centred number */
  .amounts .value {
    position: relative;
    font-size: 0.7rem;
  }

  .trail small {
    position: absolute;
    left: 100%;
    bottom: 0.1em;
  }

  /* the amount, in its ring under the icon */
  .ring.small {
    align-content: center;
    gap: 0.25rem;
  }

  .amount {
    font-size: 0.65rem;
    line-height: 1;
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }

  /* a ring: its arcs round its icon */
  .ring {
    position: relative;
    display: grid;
    place-items: center;
    width: 4.25rem;
    aspect-ratio: 1;
    border-radius: 50%;
    color: color-mix(in srgb, var(--tint), var(--text) 30%); /* stands out in light and dark */
  }

  /* right: a check under the icon */
  .arcs {
    position: absolute;
    inset: 0;
    rotate: -90deg; /* from the top */
    fill: none;
    stroke-width: 3;
  }

  .rail {
    stroke: color-mix(in srgb, var(--tint) 16%, transparent);
  }

  /* see-through, so a second round shows stronger where it crosses the first */
  .arc {
    stroke: color-mix(in srgb, var(--tint) 65%, transparent);
    stroke-linecap: round;
  }

  /* past the goal: brighter, so it stands out over the first round */
  .arc.more {
    stroke: color-mix(in srgb, var(--tint), var(--text) 35%);
  }

  /* the big rings' icons a touch above the middle, leaving room for the check or x under them */
  .tracks:not(.rest) .ring > :global(svg:not(.arcs, .mark)) {
    translate: 0 -2px;
  }

  /* a small pencil beside the routine's icon, level with its middle: tap to change the routine */
  .edit {
    position: absolute;
    left: calc(100% + 4px);
    top: calc(50% - 9px);
    display: grid;
    place-items: center;
    width: 18px;
    height: 18px;
    color: color-mix(in srgb, var(--tint), var(--text) 30%); /* stands out in light and dark */
  }

  .edit :global(svg) {
    display: block;
  }

  .ring :global(.bad) {
    color: var(--red);
  }

  .ring :global(.mark) {
    position: absolute;
    bottom: 0.55rem;
  }

  .ring.small {
    width: 2.85rem;
  }

  small {
    margin-left: 0.1em;
    font-size: 0.6rem;
    opacity: 0.8;
  }

  /* round, its plus on its edge */
  .apple {
    position: relative;
    align-self: center;
    width: 2.75rem;
    height: 2.75rem;
  }

  .plus {
    position: absolute;
    right: 0;
    bottom: 0;
    display: grid;
    place-items: center;
    width: 16px; /* whole pixels, so the plus lands right in the middle */
    height: 16px;
    border-radius: 50%;
    background: color-mix(in srgb, var(--tint) 14%, var(--bg));
    color: color-mix(in srgb, var(--tint), var(--text) 30%); /* stands out in light and dark */
  }

  .plus :global(svg) {
    display: block;
  }

  .value {
    font-size: 0.75rem;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .tracks {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--space-3) var(--space-2);
    padding-inline: var(--space-3);
  }

  .rest {
    grid-template-columns: repeat(4, 1fr);
  }

  /* the rest: round buttons in their colour */
  .rest .add {
    position: relative;
    width: 3rem;
    height: 3rem;
    color: color-mix(in srgb, var(--tint), var(--text) 30%);
  }

  .track {
    --chip-color: var(--tint);
    display: grid;
    justify-items: center;
    gap: 0.3rem;
    padding: 0;
    border: none;
    background: none;
    font: inherit;
  }

  .pair {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: var(--space-2);
    padding-inline: var(--space-3);
  }

  .pair:has(.routine) {
    grid-template-columns: 1fr 1fr;
    align-items: start;
    margin-top: var(--space-2); /* a little more room under the buttons */
  }

  .routine {
    display: grid;
    gap: 0.35rem;
  }

  /* the icon centred over the checks under it; the count as far in from the right as the checks from the left */
  .routine-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-right: 0.55rem;
  }

  .routine-head .value {
    font-size: 0.85rem;
  }

  .routine .add {
    position: relative;
    width: 2.2rem;
    height: 2.2rem;
  }

  .check {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.2rem 0.2rem 0.2rem 0.55rem; /* the box under the icon's centre: (2.2 - 1.1) / 2 */
    border: none;
    background: none;
    color: var(--text);
    font: inherit;
    font-size: 0.85rem;
    text-align: left;
  }

  .check.done {
    color: var(--text-muted);
  }

  .box {
    display: grid;
    flex: none;
    place-items: center;
    width: 1.1rem;
    height: 1.1rem;
    border: 1.5px solid var(--tint);
    border-radius: 50%;
    color: var(--surface);
  }

  .done .box {
    background: var(--tint);
  }

  /* the pet in the middle; its buttons on each side, as wide, so it stays centred */
  .head {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: start;
    gap: var(--space-2);
    border-bottom: 1px solid var(--border); /* the ground: under the pet and its buttons */
    margin-top: -1.125rem; /* the arc's top just under the time till night */
  }

  /* as wide as there's room for, its three chips in a row */
  .pet {
    --pet: 160px;
    position: relative;
    align-self: end; /* on the ground */
    display: flex;
    width: min(15rem, 100vw - 9.5rem);
  }

  /* the time till night: up in the page's top padding, centred over the arc; the page below moves down for it */
  .until {
    margin: 0;
    text-align: center;
    font-size: 0.85rem;
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }

  /* a + before it, hanging out to the left, so the time itself stays centred */
  .count {
    position: relative;
  }

  .sign {
    position: absolute;
    right: 100%;
    padding-right: 0.05em;
    font-feature-settings: 'case'; /* at the digits' middle */
  }

  /* at night, the sleep icon instead: purple, at the digits' middle, a little apart */
  .sign :global(svg) {
    display: block;
    margin: 0.27em 0.2em 0 0;
    color: var(--purple);
  }

  /* its colon blinks, a second on, a second off */
  .tick {
    animation: tick 2s steps(1) infinite;
    font-feature-settings: 'case'; /* raised to the digits' middle, as inter does for a colon between digits (which its own span breaks) */
  }

  @keyframes tick {
    50% {
      opacity: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .tick {
      animation: none;
    }
  }

  /* over the pet, taking no room: the arc, and the sun and moon at its ends */
  .sky {
    position: absolute;
    inset: -4px 0 auto;
    height: 55%;
    z-index: 1;
    pointer-events: none;
  }

  .sky svg {
    width: 100%;
    height: 100%;
    overflow: visible;
  }

  .sky path {
    fill: none;
    stroke: url(#day);
    stroke-width: 1.75px;
    stroke-linecap: round;
    vector-effect: non-scaling-stroke;
    opacity: 0.85;
  }

  /* round buttons, bare till pressed (then their droplet) */
  .rise,
  .night {
    --chip-color: var(--tint);
    position: absolute;
    top: 70%;
    translate: -50% calc(-50% + 2px);
    display: grid;
    place-items: center;
    align-content: center;
    gap: 2px;
    width: 2.75rem;
    height: 2.75rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: none;
    color: var(--tint);
    pointer-events: auto;
    font: inherit;
  }

  .rise :global(svg),
  .night :global(svg) {
    display: block;
  }

  /* lit while pressed, as the buttons on the left */
  .rise:active,
  .night:active {
    background: color-mix(in srgb, var(--tint) 32%, transparent);
  }

  @media (hover: hover) {
    .rise:hover,
    .night:hover {
      background: color-mix(in srgb, var(--tint) 26%, transparent);
    }
  }

  /* their times inside them, under the icon */
  .time {
    font-size: 0.6rem;
    line-height: 1;
    color: color-mix(in srgb, var(--text) 55%, var(--text-muted)); /* between muted and full */
    font-variant-numeric: tabular-nums;
  }

  .rise {
    --tint: var(--orange);
    left: 8%;
  }

  .night {
    --tint: var(--purple);
    left: 92%;
  }

  .left {
    display: grid;
    align-self: end; /* down by the ground, as the pet */
    justify-self: end;
    gap: 2px;
    padding-bottom: var(--space-1); /* clear of the ground: the buttons go up, the ground stays */
  }

  .icon,
  .plan {
    --chip-color: var(--accent);
    display: grid;
    place-items: center;
    border: none;
    background: none;
    color: var(--text-muted);
    font: inherit;
    cursor: pointer;
  }

  .icon {
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 50%;
  }

  /* the plan: its icon over its word, on a soft card */
  /* round as the others, level with the middle one on the left (on a column as tall as theirs, by the
     ground); its word under it */
  .plan {
    position: relative;
    align-self: end;
    justify-self: start;
    margin-bottom: calc(var(--space-1) + (2 * 2.75rem + 4px) / 2);
    background: color-mix(in srgb, var(--glass) 25%, transparent);
  }

  .label {
    position: absolute;
    top: calc(100% + 0.15rem);
    font-size: 0.75rem;
  }
  /* each its own soft colour, shown while pressed (its droplet too) */
  .tinted {
    --chip-color: var(--tint);
  }

  .tinted:active {
    background: color-mix(in srgb, var(--tint) 32%, transparent);
  }

  .icon:not(.tinted):active,
  .plan:active {
    background: color-mix(in srgb, var(--accent) 20%, transparent);
  }

  @media (hover: hover) and (pointer: fine) {
    .tinted:hover {
      background: color-mix(in srgb, var(--tint) 26%, transparent);
    }

    .icon:not(.tinted):hover,
    .plan:hover {
      background: color-mix(in srgb, var(--accent) 14%, transparent);
    }
  }
</style>
