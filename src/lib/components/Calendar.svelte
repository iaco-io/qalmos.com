<script lang="ts">
  import { FIRST_DAY, CARE_DAYS, locale, weekdayLetter, weekIndex } from '#lib/week.ts';
  import { day, sameDay, shiftMonth } from '#lib/selected.svelte.ts';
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

  // a long press opens a loupe above the finger; sliding picks the exact day
  const HOLD = 400; // ms
  const LOUPE = 56; // px, its size
  const LIFT = 32; // px between the finger and the loupe
  let loupe = $state<{ left: number; top: number; date: Date } | null>(null);

  function pick(x: number, y: number) {
    const cell = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-day]');
    if (cell) {
      const { selected } = day;
      const date = new Date(selected.getFullYear(), selected.getMonth(), Number(cell.dataset.day));
      if (!sameDay(date, selected)) day.selected = date;
    }
    // above the finger, or beside it when the screen edge is too close
    const above = y - LIFT - LOUPE >= 4;
    loupe = {
      left: above ? x - LOUPE / 2 : x + LIFT,
      top: above ? y - LIFT - LOUPE : Math.max(4, y - LOUPE / 2),
      date: day.selected,
    };
  }

  function longPress(element: HTMLElement) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let start = { x: 0, y: 0 };

    const touchStart = (event: TouchEvent) => {
      const { clientX: x, clientY: y } = event.touches[0];
      start = { x, y };
      timer = setTimeout(() => {
        carousel.cancel();
        pick(x, y);
      }, HOLD);
    };

    const touchMove = (event: TouchEvent) => {
      const { clientX: x, clientY: y } = event.touches[0];
      if (loupe) pick(x, y);
      else if (Math.hypot(x - start.x, y - start.y) > 8) clearTimeout(timer);
    };

    const touchEnd = () => {
      clearTimeout(timer);
      loupe = null;
    };

    element.addEventListener('touchstart', touchStart, { passive: true });
    element.addEventListener('touchmove', touchMove, { passive: true });
    element.addEventListener('touchend', touchEnd);
    element.addEventListener('touchcancel', touchEnd);
    return () => {
      clearTimeout(timer);
      element.removeEventListener('touchstart', touchStart);
      element.removeEventListener('touchmove', touchMove);
      element.removeEventListener('touchend', touchEnd);
      element.removeEventListener('touchcancel', touchEnd);
    };
  }
</script>

<div class="calendar" class:moving={carousel.moving} {@attach carousel.attach} {@attach longPress}>
  {#if loupe}
    <div class="loupe" style:left="{loupe.left}px" style:top="{loupe.top}px" aria-hidden="true">
      <span class="loupe-day">{loupe.date.getDate()}</span>
      <span class="loupe-weekday">{weekdayLetter(loupe.date.getDay())}</span>
    </div>
  {/if}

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
              class:today={date !== null && sameDay(date, day.today)}
              class:selected={shift === 0 && date !== null && sameDay(date, day.selected)}
              data-day={shift === 0 ? date?.getDate() : undefined}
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
    -webkit-user-select: none;
    user-select: none;
    overflow: hidden;
    touch-action: pan-y;
  }

  /* while sliding, the months fade in and out at the sides */
  .calendar.moving {
    -webkit-mask-image: linear-gradient(to right, transparent, black 15%, black 85%, transparent);
    mask-image: linear-gradient(to right, transparent, black 15%, black 85%, transparent);
  }

  /* floats above the finger, so the day under it stays readable */
  .loupe {
    position: fixed;
    z-index: 20;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.15rem;
    width: 56px;
    height: 56px;
    border: 1px solid var(--accent-border);
    border-radius: 50%;
    background: var(--glass);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    color: var(--text);
    line-height: 1;
    pointer-events: none;
    animation: loupe-in 0.15s ease-out;
  }

  .loupe-day {
    font-size: 1.3rem;
    font-weight: var(--weight-light);
  }

  .loupe-weekday {
    font-size: 0.65rem;
    opacity: 0.6;
  }

  @keyframes loupe-in {
    from {
      scale: 0.6;
      opacity: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .loupe {
      animation: none;
    }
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
