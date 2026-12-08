<script lang="ts">
  import { CARE_DAYS, weekdayLetter, weekIndex } from '#lib/week.ts';
  import { day, today, sameDay, shiftDay } from '#lib/selected.svelte.ts';
  import { Carousel } from '#lib/carousel.svelte.ts';
  import { droplet } from '#lib/droplet.ts';
  import { Glide } from '#lib/glide.svelte.ts';

  function weekOf(shift: number) {
    const { selected } = day;
    const start = selected.getDate() - weekIndex(selected) + shift;
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(selected.getFullYear(), selected.getMonth(), start + index);
      return { date, letter: weekdayLetter(date.getDay()), care: CARE_DAYS.has(date.getDay()) };
    });
  }

  // previous, current and next week, so neighbours can slide in
  const weeks = $derived([-7, 0, 7].map((shift) => ({ shift, days: weekOf(shift) })));

  // one deep forest pill that glides to the selected day, like the menu bar circle
  const glide = new Glide();

  // sliding the weeks with a finger
  const carousel = new Carousel((direction) => shiftDay(direction * 7));
</script>

<div class="tabbar" {@attach carousel.attach}>
  <div
    class="track"
    class:sliding={carousel.sliding}
    style:translate={carousel.translate}
    ontransitionend={carousel.settle}
  >
    {#each weeks as week (week.shift)}
      <div
        class="week"
        role={week.shift === 0 ? 'tablist' : undefined}
        aria-hidden={week.shift !== 0}
        inert={week.shift !== 0}
        {@attach week.shift === 0 &&
          glide.follow('[aria-selected="true"] .pill', () => day.selected)}
      >
        {#if week.shift === 0}
          <span
            class="indicator"
            class:visible={glide.visible}
            class:glide={glide.animate}
            style:width="{glide.width}px"
            style:height="{glide.height}px"
            style:translate="{glide.x}px {glide.y}px"
          ></span>
        {/if}

        {#each week.days as { date, letter, care } (date.getTime())}
          <button
            type="button"
            role="tab"
            class="day"
            class:care
            class:today={sameDay(date, today)}
            aria-selected={sameDay(date, day.selected)}
            onclick={(event) => {
              droplet(event.currentTarget.querySelector('.pill')!);
              day.selected = date;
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
  /* the visible window; a little vertical room so pressed pills aren't clipped */
  .tabbar {
    overflow: hidden;
    margin: -3px calc(-1 * var(--space-1) / 2);
    padding: 3px 0;
    touch-action: pan-y;
  }

  /* three weeks side by side: previous, current, next */
  .track {
    display: flex;
    width: 300%;
  }

  .track.sliding {
    transition: translate 0.3s ease-out;
  }

  .week {
    position: relative;
    display: flex;
    flex: 1;
    gap: var(--space-1);
    padding: 0 calc(var(--space-1) / 2);
  }

  .indicator {
    position: absolute;
    top: 0;
    left: 0;
    border-radius: 999px;
    background: var(--forest);
    opacity: 0;
    pointer-events: none;
  }

  .indicator.visible {
    opacity: 1;
  }

  .indicator.glide {
    transition: translate 0.45s cubic-bezier(0.34, 1.3, 0.64, 1);
  }

  @media (prefers-reduced-motion: reduce) {
    .indicator.glide {
      transition: none;
    }
  }

  .day {
    position: relative;
    flex: 1;
    padding: 0;
    border: none;
    background: none;
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }

  .pill {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.15rem;
    width: 100%;
    height: 2.75rem;
    padding-top: 0.35rem;
    border: 1px solid transparent;
    border-radius: 999px;
    background: color-mix(in srgb, var(--glass) 25%, transparent);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    font-weight: var(--weight-light);
    line-height: 1;
    transition:
      background 0.2s,
      color 0.2s;
  }

  .number {
    font-size: 0.9rem;
  }

  .letter {
    font-size: 0.55rem;
    opacity: 0.6;
  }

  .care .pill {
    color: var(--accent);
  }

  .today .pill {
    border-color: var(--accent-border);
  }

  .day[aria-selected='true'] .pill {
    border-color: transparent;
    background: transparent;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
    color: var(--on-forest);
  }

  @media (hover: hover) {
    .day:hover .pill {
      background: color-mix(in srgb, var(--accent) 12%, var(--glass));
    }

    .day[aria-selected='true']:hover .pill {
      background: transparent;
    }
  }
</style>
