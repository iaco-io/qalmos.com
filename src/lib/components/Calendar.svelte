<script lang="ts">
  import { FIRST_DAY, CARE_DAYS, locale, weekdayLetter, weekIndex } from '#lib/week.ts';
  import { day, today, sameDay, shiftMonth } from '#lib/selected.svelte.ts';
  import { swipe } from '#lib/swipe.ts';

  const monthFormat = new Intl.DateTimeFormat(locale, { month: 'short' });

  const weekdays = Array.from({ length: 7 }, (_, index) => {
    const weekday = (FIRST_DAY + index) % 7;
    return { day: weekday, name: weekdayLetter(weekday) };
  });

  const year = $derived(day.selected.getFullYear());
  const month = $derived(day.selected.getMonth());
  const monthName = $derived(monthFormat.format(day.selected).toLowerCase());

  const cells = $derived.by(() => {
    const offset = weekIndex(new Date(year, month, 1));
    const length = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: 42 }, (_, index) => {
      const date = index - offset + 1;
      return date >= 1 && date <= length ? new Date(year, month, date) : null;
    });
  });
</script>

<div class="calendar" {@attach swipe(shiftMonth)}>
  <p class="title">{year} {monthName}</p>

  <div class="grid">
    {#each weekdays as { day, name } (day)}
      <span class="weekday" class:care={CARE_DAYS.has(day)}>{name}</span>
    {/each}

    {#each cells as date, index (index)}
      <span
        class="date"
        class:care={CARE_DAYS.has(weekdays[index % 7].day)}
        class:today={date !== null && sameDay(date, today)}
        class:selected={date !== null && sameDay(date, day.selected)}
        >{date?.getDate() ?? ''}</span
      >
    {/each}
  </div>
</div>

<style>
  .calendar {
    width: 150px;
    flex-shrink: 0;
  }

  .title {
    margin: 0 0 var(--space-1);
    font-size: 0.8rem;
    text-align: center;
    color: var(--text);
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    grid-auto-rows: 1.35rem;
    font-size: 0.7rem;
    font-weight: var(--weight-light);
  }

  .grid span {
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
    background: var(--forest);
    color: var(--on-forest);
  }
</style>
