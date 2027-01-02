<script lang="ts">
  // the pet, on the day's number, over a line and sleep, nutrition and exercise (the agenda's, and care's)
  import { Apple, Plus, Salad, Send, Soup } from '@lucide/svelte'
  import Muscle from '#lib/icons/Muscle.svelte'
  import Sleep from '#lib/icons/Sleep.svelte'
  import Pet from './Pet.svelte'
  import { droplet } from '#lib/droplet.ts'
  import { hold } from '#lib/hold.ts'
  import Popup from './Popup.svelte'
  import { sharing } from './ShareScreen.svelte'
  import { day } from '#lib/ui.svelte.ts'
  import { dayOfYear, pad } from '#lib/dates.ts'

  // the day's number behind the pet, its line, and the day's steps under it: on the agenda (care has none of them);
  // snow falling on the pet, on care
  let {
    chips = true,
    day: dayNumber = true,
    line = true,
    snow = false
  }: { chips?: boolean; day?: boolean; line?: boolean; snow?: boolean } = $props()

  // day of the year of the selected day, always 3 digits: 001 … 366
  const ordinal = $derived(pad(dayOfYear(day.selected), 3))

  // as over care's arc: in the day, the time till night (21:30); in the night, till sunrise (06:30)
  const SUNRISE = 6 * 60 + 30
  const NIGHT = 21 * 60 + 30
  let clockNow = $state(new Date())
  $effect(() => {
    const timer = setInterval(() => (clockNow = new Date()), 10_000)
    return () => clearInterval(timer)
  })
  const countdown = $derived.by(() => {
    const minutes = clockNow.getHours() * 60 + clockNow.getMinutes() + clockNow.getSeconds() / 60
    const night = minutes >= NIGHT || minutes < SUNRISE
    const left = Math.ceil(((night ? SUNRISE : NIGHT) - minutes + 24 * 60) % (24 * 60))
    const hours = Math.floor(left / 60)
    return { night, hours, minutes: left % 60 }
  })

  // the day's steps (not kept yet: a new start begins with none done): a tap marks one done, or not done
  // again. send comes first, always filled (a tap only ripples), apart (the line doesn't reach it); a long
  // press on any opens which to show (any, but at least one stays)
  const steps = $state([
    { label: 'send', icon: Send, color: 'var(--blue)', done: false, on: true },
    { label: 'breakfast', icon: Salad, color: 'var(--orange)', done: false, on: true },
    { label: 'exercise', icon: Muscle, color: 'var(--green)', done: false, on: true },
    { label: 'meal', icon: Soup, color: 'color-mix(in srgb, var(--orange) 70%, var(--red))', done: false, on: true },
    {
      label: 'fruit',
      icon: Apple,
      color: 'color-mix(in srgb, var(--orange) 75%, var(--yellow))',
      done: false,
      on: false
    },
    { label: 'sleep', icon: Sleep, color: 'var(--purple)', done: false, on: true }
  ])
  const shown = $derived(steps.filter((step) => step.on))
  const sendShown = $derived(steps[0].on)
  const joined = $derived(shown.length - (sendShown ? 1 : 0) > 1) // the line: only between two steps or more
  let choosing = $state(false)
</script>

<div class="pet-side">
  <div class="pet-area">
    <!-- behind the pet, at the top centre of the area above the line -->
    {#if dayNumber}
      <p class="ordinal" aria-label="day {Number(ordinal)} of the year">{ordinal}</p>{/if}
    <div class="pet"><Pet {snow} /></div>
  </div>
  {#if line}<hr />{/if}
  {#if chips}
    <div class="row" class:joined style:--n={shown.length} style:--from={sendShown ? 1 : 0}>
      {#each shown as step (step.label)}
        <button
          type="button"
          class="step"
          class:done={step.done || step.label === 'send'}
          class:stack={step.label === 'sleep'}
          aria-pressed={step.label === 'send' ? undefined : step.done}
          aria-label={step.label}
          style:--step={step.color}
          {@attach hold(() => (choosing = true))}
          onclick={(event) => {
            if (step.label === 'send') sharing.open = true
            else step.done = !step.done
            droplet(event.currentTarget)
          }}
        >
          {#if step.label === 'sleep'}
            <!-- as over care's arc: zzz at night (till sunrise), + in the day (till night) -->
            {#if countdown.night}<step.icon size={9} strokeWidth={2} aria-hidden="true" />{:else}<Plus
                size={9}
                strokeWidth={2.5}
                aria-hidden="true"
              />{/if}
            <span class="count">{pad(countdown.hours, 2)}<span class="tick">:</span>{pad(countdown.minutes, 2)}</span>
          {:else}
            <step.icon size={15} strokeWidth={1.75} aria-hidden="true" />
          {/if}
        </button>
      {/each}
    </div>
    <Popup open={choosing} onclose={() => (choosing = false)}>
      <ul class="choose">
        {#each steps as step (step.label)}
          <li>
            <button
              type="button"
              class="pick"
              style:--step={step.color}
              aria-pressed={step.on}
              disabled={step.on && shown.length === 1}
              onclick={() => (step.on = !step.on)}
            >
              <step.icon size={18} strokeWidth={1.75} aria-hidden="true" />{step.label}
            </button>
          </li>
        {/each}
      </ul>
    </Popup>
  {/if}
</div>

<style>
  .pet-side {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }

  .pet-area {
    position: relative;
    isolation: isolate; /* keeps the number just behind the pet, not behind the page */
    flex: 1; /* fills everything above the line, so the number sits at its very top */
    display: flex;
    align-items: flex-end;
    justify-content: center;
    width: 100%;
  }

  .pet {
    /* the largest square that keeps the bar as short as the calendar (a page can ask for another: --pet) */
    width: var(--pet, 130px);
    height: var(--pet, 130px);
  }

  .ordinal {
    position: absolute;
    top: 0.25rem;
    left: 0;
    right: 0;
    z-index: -1;
    margin: 0;
    font-size: 4.75rem;
    font-weight: 100;
    /* thinner than the font's thinnest weight: a background-colored outline trims each stroke */
    -webkit-text-stroke: 0.75px var(--bg);
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.1em;
    text-indent: -0.1em; /* balances the space letter-spacing removes after the last digit */
    line-height: 1;
    text-box: trim-both cap alphabetic;
    text-align: center;
    color: color-mix(in srgb, var(--text-muted) 45%, transparent);
  }

  hr {
    width: 100%;
    margin: 0;
    border: none;
    border-top: 1px solid var(--border);
  }

  /* the day's path: a line, its 6 steps on it */
  /* send, then (apart) the day's steps on their line */
  /* the circles evenly spaced, with the same space at both ends; the line runs only under the day's steps */
  .row {
    --circle: 1.7rem;
    position: relative;
    display: flex;
    justify-content: space-evenly; /* the same space between the circles, and at both ends */
    align-items: center;
    width: 100%;
    height: 2.5rem; /* as tall as the chips it replaces, so the bar keeps its height */
    margin: var(--space-2) 0 0;
  }

  /* which steps show: each lit in its colour when on */
  .choose {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .pick {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    padding: var(--space-2) var(--space-3);
    border: none;
    border-radius: 999px;
    background: none;
    color: var(--text-muted);
    font: inherit;
  }

  /* the last one on can't go */
  .pick:disabled {
    opacity: 0.6;
  }

  .pick[aria-pressed='true'] {
    background: color-mix(in srgb, var(--step) 18%, transparent);
    color: var(--text);
  }

  .pick[aria-pressed='true'] :global(svg) {
    color: var(--step);
  }

  /* (icons as blocks: inline, they sat on a text baseline, a little high in their circles) */
  .step :global(svg) {
    display: block;
    flex: none;
  }

  .row.joined::before {
    content: '';
    position: absolute;
    top: 50%;
    --gap: calc((100% - var(--n) * var(--circle)) / (var(--n) + 1));
    left: calc(var(--gap) * (var(--from) + 1) + var(--circle) * (var(--from) + 0.5));
    right: calc(var(--gap) + var(--circle) / 2);
    border-top: 1px solid color-mix(in srgb, var(--text-muted) 45%, transparent); /* the steps' line: a visible grey */
  }

  /* not done yet: a hairline and icon in its colour; done: filled with it */
  .step {
    --droplet: var(--step); /* the ring, in the circle's color */
    position: relative;
    display: grid;
    place-items: center;
    width: var(--circle);
    height: var(--circle);
    padding: 0;
    border: none;
    box-shadow: inset 0 0 0 0.5px var(--step); /* a hairline (a border rounds up to a whole pixel) */
    border-radius: 50%;
    background: var(--bg);
    color: var(--step);
    font: inherit; /* the app's font (a button takes the system's, whose 0 has a line in it) */
  }

  .step.done {
    box-shadow: none;
    background: color-mix(in srgb, var(--step) 30%, var(--bg));
  }

  /* while pressed, it lights up in its colour, as the care page's buttons do */
  .step:active {
    background-image: linear-gradient(
      color-mix(in srgb, var(--step) 18%, transparent),
      color-mix(in srgb, var(--step) 18%, transparent)
    );
  }

  .count {
    color: var(--text);
  }

  /* sleep: a circle like the others, its zzz small over the time till night */
  .step.stack {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0.05rem;
    padding-bottom: 3px; /* the icon and time a little up */
  }

  .step.stack :global(svg) {
    translate: 0 -1.5px; /* the icon a little higher, apart from the time */
  }

  /* the time till night, in the sleep step: small, its colon blinking */
  .count {
    translate: 0 -1px;
    font-size: 0.56rem;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
    line-height: 1;
    text-box: trim-both cap alphabetic; /* the digits' own height, centred like the icon */
  }

  .tick {
    font-feature-settings: 'case'; /* at the digits' middle, as inter does for a colon between digits (its own span breaks that) */
    animation: tick 2s steps(1) infinite;
  }

  @keyframes tick {
    50% {
      opacity: 0;
    }
  }
</style>
