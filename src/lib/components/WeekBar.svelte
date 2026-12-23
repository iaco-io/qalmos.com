<script lang="ts">
  import { addDays, CARE_DAYS, daysBetween, sameDay, weekdayShort, weekIndex } from '#lib/dates.ts'
  import { day } from '#lib/ui.svelte.ts'
  import { Carousel } from '#lib/carousel.svelte.ts'
  import { droplet } from '#lib/droplet.ts'
  import { Glide } from '#lib/glide.svelte.ts'
  import GlideIndicator from './GlideIndicator.svelte'

  // the first day of the selected day's week, moved by some days
  const weekStart = (shift: number) => addDays(day.selected, shift - weekIndex(day.selected))

  function weekOf(shift: number) {
    const first = weekStart(shift)
    return Array.from({ length: 7 }, (_, index) => {
      const date = addDays(first, index)
      return { date, letter: weekdayShort(date.getDay()), care: CARE_DAYS.has(date.getDay()) }
    })
  }

  // previous, current and next week, so neighbours can slide in
  const weeks = $derived([-7, 0, 7].map((shift) => ({ shift, days: weekOf(shift) })))

  // one deep forest pill that glides to the selected day, like the menu bar circle
  const glide = new Glide()

  // sliding the weeks with a finger: forwards lands on the week's first day, backwards on its last
  // (or on today, in today's week)
  function slideWeek(direction: number) {
    const first = weekStart(direction * 7)
    const today = daysBetween(first, day.today)
    day.selected = addDays(first, today >= 0 && today < 7 ? today : direction > 0 ? 0 : 6)
  }
  const carousel = new Carousel(slideWeek)
</script>

<div class="weekbar" {@attach carousel.attach}>
  <div
    class="track"
    class:sliding={carousel.sliding}
    class:moving={carousel.moving}
    style:translate={carousel.translate}
    ontransitionend={carousel.settle}
  >
    {#each weeks as week (week.shift)}
      <div
        class="week"
        role={week.shift === 0 ? 'tablist' : undefined}
        aria-hidden={week.shift !== 0}
        inert={week.shift !== 0}
        {@attach week.shift === 0 && glide.follow('[aria-selected="true"] .pill', () => day.selected)}
      >
        {#if week.shift === 0}
          <GlideIndicator {glide} />
        {/if}

        {#each week.days as { date, letter, care }, index (index)}
          <button
            type="button"
            role="tab"
            class="day"
            class:care
            class:today={sameDay(date, day.today)}
            aria-selected={sameDay(date, day.selected)}
            onclick={(event) => {
              droplet(event.currentTarget.querySelector('.pill')!)
              day.selected = date
            }}
          >
            <span class="pill">
              <span class="number">{date.getDate()}</span>
              <span class="letter">{letter}</span>
            </span>
          </button>
        {/each}
      </div>
    {/each}
  </div>
</div>

<style>
  /* the visible window, out to the screen's sides (no clipping while sliding);
     a little vertical room so pressed pills aren't clipped */
  .weekbar {
    overflow: hidden;
    margin: -4px calc(-1 * var(--space-3));
    padding: 4px 0;
    touch-action: pan-y;
  }

  /* three weeks side by side: previous, current, next */
  .track {
    display: flex;
    width: 300%;
    /* always on its own layer: when a slide ends, Safari would otherwise redraw the text (a blink) */
    will-change: translate;
  }

  .track.sliding {
    transition: translate 0.3s ease-out;
  }

  .week {
    position: relative;
    display: flex;
    flex: 1;
    min-width: 0; /* exactly a third each, whatever its numbers (else a wider week pushes the others out of place) */
    gap: var(--space-1);
    /* each week spans the whole window; its pills keep their place inside it */
    padding: 0 var(--space-3);
  }

  .day {
    position: relative;
    flex: 1;
    min-width: 0; /* all seven alike, "1" or "31" */
    padding: 0;
    border: none;
    background: none;
    color: color-mix(in srgb, var(--text) 75%, transparent); /* a little softer than body text */
    font: inherit;
    cursor: pointer;
  }

  .pill {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.15rem;
    width: 100%;
    height: 2.25rem;
    padding-top: 0.2rem;
    border-radius: 999px; /* the droplet ring copies this shape */
    font-weight: var(--weight-light);
    line-height: 1;
    transition: color 0.2s;
  }

  /* layers: pill glass (0) < gliding indicator (1) < numbers and letters (2),
     so the indicator stays on top of every pill it slides over */
  .pill::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 0;
    border: 1px solid transparent;
    border-radius: 999px;
    background: color-mix(in srgb, var(--glass) 25%, transparent);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    transition: background 0.2s;
  }

  .number,
  .letter {
    position: relative;
    z-index: 2;
    translate: 0 calc(0.15rem + 0.5px); /* lower: their ink a touch below the middle (measured) */
  }

  .number {
    font-size: 0.9rem;
  }

  .letter {
    font-size: 0.65rem;
    opacity: 0.6;
  }

  .care .pill {
    color: color-mix(in srgb, var(--accent) 75%, transparent);
  }

  .today .pill::before {
    border-color: var(--accent-border);
  }

  /* the droplet scales the pill, which lifts it into a layer of its own;
     the selected pill's glass is clear, so it can safely sit above the indicator */
  .day[aria-selected='true'] .pill {
    z-index: 2;
    color: var(--on-forest);
  }

  .day[aria-selected='true'] .pill::before {
    border-color: transparent;
    background: transparent;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }

  /* while the weeks move, the glass loses its blur: Safari drops the numbers and letters
     during the slide's animation when they sit beside a blurred backdrop */
  .moving .pill::before {
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }

  @media (hover: hover) {
    .day:hover .pill::before {
      background: color-mix(in srgb, var(--accent) 12%, var(--glass));
    }

    .day[aria-selected='true']:hover .pill::before {
      background: transparent;
    }
  }

  /* while pressed, buttons light up too (on touch as well) */
  .day:active .pill::before {
    background: color-mix(in srgb, var(--accent) 12%, var(--glass));
  }

  .day[aria-selected='true']:active .pill::before {
    background: transparent;
  }
</style>
