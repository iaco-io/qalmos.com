<script lang="ts">
  import { on } from 'svelte/events'
  import { listen } from '#lib/gestures.ts'
  import { droplet } from '#lib/droplet.ts'
  import { HOLD } from '#lib/hold.ts'
  import { FIRST_DAY, CARE_DAYS, locale, sameDay, weekdayLetter, weekdayShort, weekIndex } from '#lib/dates.ts'
  import { day } from '#lib/ui.svelte.ts'
  import { Glide } from '#lib/glide.svelte.ts'
  import GlideIndicator from './GlideIndicator.svelte'
  import { Carousel } from '#lib/carousel.svelte.ts'

  // a month calendar: shows the month of `selected` (circled), and gives back the day picked
  // (a click with a mouse, a long press with the loupe, or a tap when `tap` is on);
  // sliding sideways goes to the neighbouring months, through `onmonth` when given; with `edges`, it has
  // room at its sides, empty at rest, where the neighbours fade in while sliding (never over the month)
  let {
    selected,
    onpick,
    onmonth,
    tap = false,
    edges = false
  }: {
    selected: Date
    onpick: (date: Date) => void
    onmonth?: (delta: number) => void
    tap?: boolean
    edges?: boolean
  } = $props()

  // the month shown: follows `selected`, and can be slid away from it
  let shown = $state(new Date())
  $effect.pre(() => {
    shown = new Date(selected.getFullYear(), selected.getMonth(), 1)
  })

  function slide(delta: number) {
    if (onmonth) onmonth(delta)
    else shown = new Date(shown.getFullYear(), shown.getMonth() + delta, 1)
  }

  const monthFormat = new Intl.DateTimeFormat(locale, { month: 'short' })

  const weekdays = Array.from({ length: 7 }, (_, index) => {
    const weekday = (FIRST_DAY + index) % 7
    return { day: weekday, name: weekdayLetter(weekday) }
  })

  function monthOf(shift: number) {
    const first = new Date(shown.getFullYear(), shown.getMonth() + shift, 1)
    const year = first.getFullYear()
    const month = first.getMonth()
    const offset = weekIndex(first)
    const length = new Date(year, month + 1, 0).getDate()
    const cells = Array.from({ length: 42 }, (_, index) => {
      const date = index - offset + 1
      return date >= 1 && date <= length ? new Date(year, month, date) : null
    })
    return { shift, year, name: monthFormat.format(first).toLowerCase(), cells }
  }

  // previous, current and next month, so neighbours can slide in
  const months = $derived([-1, 0, 1].map(monthOf))

  // one deep forest circle that glides to the selected day
  const glide = new Glide()

  // sliding the months with a finger
  const carousel = new Carousel(slide)

  // a long press opens a loupe up and left of the finger that magnifies what is right under the loupe
  // (so the finger never hides it); the day in its centre is picked when the finger lifts
  const LOUPE = 120 // px, its size
  const ZOOM = 2.5
  const LIFT = 32 // px between the finger and the loupe
  const FAR = 25 // px past the calendar where the loupe shows it can't pick anything
  let loupe = $state<{ x: number; y: number; grid: DOMRect; hovered: Date | null; far: boolean } | null>(null)

  function pick(fingerX: number, fingerY: number) {
    // the loupe's centre: 30° off vertical (mostly up, a little left), even past the screen edge
    const distance = LIFT + LOUPE / 2
    const x = fingerX - distance * 0.5
    const y = fingerY - distance * 0.87

    // the day under that point, worked out from the grid (works off screen too):
    // 7 columns, and 7 rows of which the first holds the weekday letters
    const grid = loupe?.grid ?? calendar.querySelector('[data-day]')!.parentElement!.getBoundingClientRect()
    const column = Math.floor(((x - grid.left) / grid.width) * 7)
    const row = Math.floor(((y - grid.top) / grid.height) * 7) - 1
    const inside = column >= 0 && column < 7 && row >= 0 && row < 6
    const hovered = inside ? months[1].cells[row * 7 + column] : null

    // how far the loupe's centre is outside the calendar (0 while inside)
    const area = calendar.getBoundingClientRect()
    const outside = Math.hypot(Math.max(area.left - x, 0, x - area.right), Math.max(area.top - y, 0, y - area.bottom))

    loupe = { x, y, grid, hovered, far: outside > FAR }
  }
  const isHovered = (date: Date) => loupe?.hovered != null && sameDay(date, loupe.hovered)

  let calendar = $state() as HTMLElement

  // with a mouse (or any tap, when `tap` is on), clicking a day of the month picks it
  function clickToPick(grid: HTMLElement) {
    return on(grid, 'click', (event) => {
      if (!tap && !matchMedia('(pointer: fine)').matches) return
      const cell = (event.target as Element).closest<HTMLElement>('[data-day]')
      if (!cell) return
      droplet(cell)
      onpick(new Date(shown.getFullYear(), shown.getMonth(), Number(cell.dataset.day)))
    })
  }

  // the loupe lives above everything else on the page: in <body>, or in the dialog the calendar
  // is in (a dialog sits above the whole page); it keeps the calendar's size
  function toTop(node: HTMLElement) {
    const top = calendar.closest('dialog') ?? document.body
    top.append(node)
    return () => node.remove()
  }

  // a bigger calendar needs less zoom to look the same in the loupe
  const zoom = () => ZOOM / (Number(getComputedStyle(calendar).getPropertyValue('--scale')) || 1)

  function longPress(element: HTMLElement) {
    calendar = element
    let timer: ReturnType<typeof setTimeout> | undefined
    let start = { x: 0, y: 0 }

    const touchStart = (event: TouchEvent) => {
      const { clientX: x, clientY: y } = event.touches[0]
      start = { x, y }
      timer = setTimeout(() => {
        carousel.cancel()
        pick(x, y)
      }, HOLD)
    }

    const touchMove = (event: TouchEvent) => {
      const { clientX: x, clientY: y } = event.touches[0]
      if (loupe) pick(x, y)
      else if (Math.hypot(x - start.x, y - start.y) > 8) clearTimeout(timer)
    }

    const touchEnd = () => {
      clearTimeout(timer)
      if (loupe?.hovered) onpick(loupe.hovered)
      loupe = null
    }

    return listen(
      on(element, 'touchstart', touchStart, { passive: true }),
      on(element, 'touchmove', touchMove, { passive: true }),
      on(element, 'touchend', touchEnd),
      on(element, 'touchcancel', touchEnd),
      () => clearTimeout(timer)
    )
  }
</script>

{#snippet dates(
  cells: (Date | null)[],
  selected: (date: Date) => boolean,
  pickable: boolean,
  hovered: (date: Date) => boolean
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
    >
      {date?.getDate() ?? ''}{#if date !== null && hovered(date)}<span class="letter">
          {weekdayShort(date.getDay())}
        </span>{/if}
    </span>
  {/each}
{/snippet}

<div
  class="calendar"
  class:tap
  class:edges
  class:moving={carousel.moving}
  {@attach carousel.attach}
  {@attach longPress}
>
  {#if loupe}
    {@const { x, y, grid, far } = loupe}
    <div
      {@attach toTop}
      class="loupe"
      style:left="{x - LOUPE / 2}px"
      style:top="{y - LOUPE / 2}px"
      style:--size="{LOUPE}px"
      style:--scale={getComputedStyle(calendar).getPropertyValue('--scale') || 1}
      aria-hidden="true"
    >
      <div class="lens" class:far>
        <div
          class="grid"
          style:width="{grid.width}px"
          style:translate="{LOUPE / 2 - (x - grid.left) * zoom()}px {LOUPE / 2 - (y - grid.top) * zoom()}px"
          style:scale={zoom()}
        >
          {@render dates(months[1].cells, () => false, false, isHovered)}
        </div>
      </div>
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
          {@attach shift === 0 && glide.follow('.selected', () => [selected, shown])}
          {@attach shift === 0 && clickToPick}
        >
          {#if shift === 0}
            <GlideIndicator {glide} circle />
          {/if}

          {@render dates(
            cells,
            (date) => shift === 0 && sameDay(date, selected),
            shift === 0,
            (date) => shift === 0 && isHovered(date)
          )}
        </div>
      </div>
    {/each}
  </div>
</div>

<style>
  /* --scale makes a bigger calendar (in a dialog, say) */
  .calendar {
    width: calc(150px * var(--scale, 1));
    flex-shrink: 0;
    overflow: hidden;
    touch-action: pan-y;
  }

  /* with edges: room at the sides, where the neighbouring months fade in */
  .calendar.edges {
    --edge: calc(14px * var(--scale, 1));
    width: calc(150px * var(--scale, 1) + 2 * var(--edge));
    padding-inline: var(--edge);
    --fade: linear-gradient(to right, transparent, black var(--edge), black calc(100% - var(--edge)), transparent);
    -webkit-mask-image: var(--fade);
    mask-image: var(--fade);
  }

  /* (at rest, the room is empty: the neighbours show there only while sliding) */
  .calendar.edges:not(.moving) .month[aria-hidden='true'] {
    visibility: hidden;
  }

  /* without: while sliding, the months fade in and out at its sides */
  .calendar.moving:not(.edges) {
    -webkit-mask-image: linear-gradient(to right, transparent, black 15%, black 85%, transparent);
    mask-image: linear-gradient(to right, transparent, black 15%, black 85%, transparent);
  }

  /* floats above the finger: a magnified view of the calendar */
  .loupe {
    position: fixed;
    z-index: 1000;
    width: var(--size);
    pointer-events: none;
    animation: loupe-in 0.15s ease-out;
  }

  .lens {
    position: relative;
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
    box-shadow:
      0 0 0 1px var(--bg),
      0 0 0 2px var(--accent);
    color: var(--on-forest);
    font-weight: var(--weight-regular, 400);
  }

  .lens .hovered .letter {
    display: block;
    font-size: 0.4rem;
  }

  /* far from the calendar: thin green lines across the lens, nothing to pick here */
  .lens.far::after {
    content: '';
    position: absolute;
    inset: 0;
    background: repeating-linear-gradient(-45deg, var(--accent) 0 1px, transparent 1px 7px);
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
    font-size: calc(1.15rem * var(--scale, 1));
    font-weight: var(--weight-light);
    text-align: center;
    color: color-mix(in srgb, var(--text-muted) 80%, transparent);
  }

  .grid {
    position: relative;
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    grid-auto-rows: calc(1.35rem * var(--scale, 1));
    font-size: calc(0.7rem * var(--scale, 1));
    font-weight: var(--weight-light);
  }

  .weekday,
  .date {
    position: relative;
    z-index: 2;
    display: grid;
    place-items: center;
  }

  .date {
    border-radius: 50%; /* round, also for the droplet */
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

  /* with a mouse, the day under it looks selected, as a hint that a click opens it */
  @media (hover: hover) and (pointer: fine) {
    .date[data-day] {
      cursor: pointer;
    }

    .date[data-day]:hover {
      border-radius: 50%;
      background: var(--forest);
      color: var(--on-forest);
    }
  }

  /* while pressed, buttons light up too (on touch as well) */
  .date[data-day] {
    cursor: pointer;
  }

  .date[data-day]:active {
    border-radius: 50%;
    background: var(--forest);
    color: var(--on-forest);
  }
</style>
