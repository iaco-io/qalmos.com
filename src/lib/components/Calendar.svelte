<script lang="ts">
  import { FIRST_DAY, CARE_DAYS, locale, weekdayLetter, weekIndex } from '#lib/week.ts';
  import { day, today, sameDay, shiftMonth } from '#lib/selected.svelte.ts';
  import { Glide } from '#lib/glide.svelte.ts';
  import GlideIndicator from './GlideIndicator.svelte';
  import { Carousel } from '#lib/carousel.svelte.ts';

  const monthFormat = new Intl.DateTimeFormat(locale, { month: 'short' });

  const weekdays = Array.from({ length: 7 }, (_, index) => {
    const weekday = (FIRST_DAY + index) % 7;
    return { day: weekday, name: weekdayLetter(weekday) };
  });

  function monthOf(shift: number) {
    const first = new Date(day.selected.getFullYear(), day.selected.getMonth() + shift, 1);
    const year = first.getFullYear();
    const month = first.getMonth();
    const offset = weekIndex(first);
    const length = new Date(year, month + 1, 0).getDate();
    const cells = Array.from({ length: 42 }, (_, index) => {
      const date = index - offset + 1;
      return date >= 1 && date <= length ? new Date(year, month, date) : null;
    });
    return { shift, year, name: monthFormat.format(first).toLowerCase(), cells };
  }

  // previous, current and next month, so neighbours can slide in
  const months = $derived([-1, 0, 1].map(monthOf));

  // one deep forest circle that glides to the selected day
  const glide = new Glide();

  // sliding the months with a finger
  const carousel = new Carousel(shiftMonth);
</script>

<div class="calendar" class:moving={carousel.moving} {@attach carousel.attach}>
  <div
    class="track"
    class:sliding={carousel.sliding}
    style:translate={carousel.translate}
    ontransitionend={carousel.settle}
  >
    {#each months as { shift, year, name, cells } (shift)}
      <div class="month" aria-hidden={shift !== 0}>
        <p class="title">{year} {name}</p>

        <div
          class="grid"
          {@attach shift === 0 && glide.follow('.selected', () => day.selected)}
        >
          {#if shift === 0}
            <GlideIndicator {glide} circle />
          {/if}

          {#each weekdays as { day: weekday, name } (weekday)}
            <span class="weekday" class:care={CARE_DAYS.has(weekday)}>{name}</span>
          {/each}

          {#each cells as date, index (index)}
            <span
              class="date"
              class:care={CARE_DAYS.has(weekdays[index % 7].day)}
              class:today={date !== null && sameDay(date, today)}
              class:selected={shift === 0 && date !== null && sameDay(date, day.selected)}
              >{date?.getDate() ?? ''}</span
            >
          {/each}
        </div>
      </div>
    {/each}
  </div>
</div>

<style>
  .calendar {
    width: 150px;
    flex-shrink: 0;
    overflow: hidden;
    touch-action: pan-y;
  }

  /* while sliding, the months fade in and out at the sides */
  .calendar.moving {
    -webkit-mask-image: linear-gradient(to right, transparent, black 15%, black 85%, transparent);
    mask-image: linear-gradient(to right, transparent, black 15%, black 85%, transparent);
  }

  /* three months side by side: previous, current, next */
  .track {
    display: flex;
    width: 300%;
  }

  .track.sliding {
    transition: translate 0.3s ease-out;
  }

  .month {
    flex: 1;
  }

  .title {
    margin: 0 0 var(--space-1);
    font-size: 0.8rem;
    text-align: center;
    color: var(--text);
  }

  .grid {
    position: relative;
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    grid-auto-rows: 1.35rem;
    font-size: 0.7rem;
    font-weight: var(--weight-light);
  }

  .weekday,
  .date {
    position: relative;
    display: grid;
    place-items: center;
  }

  .weekday {
    position: relative;
    color: var(--text-muted);
  }

  .care {
    color: var(--accent);
  }

  .weekday.care::after {
    content: '';
    position: absolute;
    bottom: 0;
    left: 50%;
    translate: -50% 0;
    width: 3px;
    height: 3px;
    border-radius: 50%;
    background: currentColor;
  }

  .today,
  .selected {
    border-radius: 50%;
  }

  .today {
    box-shadow: inset 0 0 0 1px var(--accent-border);
  }

  .selected {
    color: var(--on-forest);
  }
</style>
