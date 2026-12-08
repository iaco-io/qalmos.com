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

  // a long press opens a loupe up and left of the finger that magnifies what is right under the loupe
  // (so the finger never hides it); the day in its centre is picked when the finger lifts
  const HOLD = 400; // ms
  const LOUPE = 120; // px, its size
  const ZOOM = 2.5;
  const LIFT = 32; // px between the finger and the loupe
  const dayFormat = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric' });
  let loupe = $state<{ x: number; y: number; grid: DOMRect; hovered: Date | null } | null>(null);

  function pick(fingerX: number, fingerY: number) {
    // the loupe's centre: diagonally up and to the left of the finger, kept on screen
    const shift = (LIFT + LOUPE / 2) / Math.SQRT2;
    const x = Math.max(4 + LOUPE / 2, fingerX - shift);
    const y = Math.max(4 + LOUPE / 2, fingerY - shift);
    const cell = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-day]');
    const grid = loupe?.grid ?? calendar.querySelector('[data-day]')!.parentElement!.getBoundingClientRect();
    const { selected } = day;
    const hovered = cell
      ? new Date(selected.getFullYear(), selected.getMonth(), Number(cell.dataset.day))
      : null;
    loupe = { x, y, grid, hovered };
  }
  const isHovered = (date: Date) => loupe?.hovered != null && sameDay(date, loupe.hovered);

  let calendar: HTMLElement;

  function longPress(element: HTMLElement) {
    calendar = element;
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
      if (loupe?.hovered) day.selected = loupe.hovered;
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

{#snippet dates(
  cells: (Date | null)[],
  selected: (date: Date) => boolean,
  pickable: boolean,
  hovered: (date: Date) => boolean,
)}
  {#each weekdays as { day: weekday, name } (weekday)}
    <span class="weekday" class:care={CARE_DAYS.has(weekday)}>{name}</span>
  {/each}

  {#each cells as date, index (index)}
    <span
      class="date"
      class:care={CARE_DAYS.has(weekdays[index % 7].day)}
      class:today={date !== null && sameDay(date, day.today)}
      class:selected={date !== null && selected(date)}
      class:hovered={date !== null && hovered(date)}
      data-day={pickable ? date?.getDate() : undefined}
      >{date?.getDate() ?? ''}{#if date !== null && hovered(date)}<span class="letter"
          >{weekdayLetter(date.getDay())}</span
        >{/if}</span
    >
  {/each}
{/snippet}

<div class="calendar" class:moving={carousel.moving} {@attach carousel.attach} {@attach longPress}>
  {#if loupe}
    {@const { x, y, grid, hovered } = loupe}
    <div
      class="loupe"
      style:left="{x - LOUPE / 2}px"
      style:top="{y - LOUPE / 2}px"
      style:--size="{LOUPE}px"
      aria-hidden="true"
    >
      <div class="lens">
        <div
          class="grid"
          style:width="{grid.width}px"
          style:translate="{LOUPE / 2 - (x - grid.left) * ZOOM}px {LOUPE / 2 - (y - grid.top) * ZOOM}px"
          style:scale={ZOOM}
        >
          {@render dates(months[1].cells, () => false, false, isHovered)}
        </div>
      </div>
      <p class="label">{hovered ? dayFormat.format(hovered).toLowerCase() : ''}</p>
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

          {@render dates(
            cells,
            (date) => shift === 0 && sameDay(date, day.selected),
            shift === 0,
            (date) => shift === 0 && isHovered(date),
          )}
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

  /* floats above the finger: a magnified view of the calendar, the picked day below it */
  .loupe {
    position: fixed;
    z-index: 20;
    width: var(--size);
    pointer-events: none;
    animation: loupe-in 0.15s ease-out;
  }

  .lens {
    width: var(--size);
    height: var(--size);
    overflow: hidden;
    border: 1px solid var(--accent-border);
    border-radius: 50%;
    background: var(--bg);
    box-shadow: 0 4px 16px rgb(0 0 0 / 0.15);
  }

  .lens .grid {
    transform-origin: 0 0;
  }

  /* the day that will be picked: a ring on the calendar, filled inside the loupe */
  .hovered {
    border-radius: 50%;
    box-shadow: 0 0 0 1.5px var(--accent);
  }

  .letter {
    display: none;
  }

  .lens .hovered {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    line-height: 1;
    background: var(--forest);
    box-shadow: 0 0 0 1px var(--bg), 0 0 0 2px var(--accent);
    color: var(--on-forest);
    font-weight: var(--weight-regular, 400);
  }

  .label {
    width: max-content;
    margin: var(--space-1) auto 0;
    padding: 0.2rem 0.5rem;
    border-radius: 999px;
    background: var(--bg);
    box-shadow: 0 2px 8px rgb(0 0 0 / 0.12);
    font-size: 0.75rem;
    color: var(--text);
  }

  .label:empty {
    visibility: hidden;
  }

  .lens .hovered .letter {
    display: block;
    font-size: 0.4rem;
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
    z-index: 2;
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
