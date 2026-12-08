<script lang="ts">
  const FIRST_DAY = 6; // saturday
  const CARE_DAYS = new Set([6, 0]); // saturday, sunday

  const locale = navigator.language;
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();

  const monthName = new Intl.DateTimeFormat(locale, { month: 'short' }).format(today).toLowerCase();
  const weekdayName = new Intl.DateTimeFormat(locale, { weekday: 'narrow' });

  // 4 jan 2026 is a sunday, so 4 + day gives a date on that weekday
  const weekdays = Array.from({ length: 7 }, (_, index) => {
    const day = (FIRST_DAY + index) % 7;
    return { day, name: weekdayName.format(new Date(2026, 0, 4 + day)).toLowerCase() };
  });

  const offset = (new Date(year, month, 1).getDay() - FIRST_DAY + 7) % 7;
  const length = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: 42 }, (_, index) => {
    const date = index - offset + 1;
    return date >= 1 && date <= length ? date : null;
  });
</script>

<div class="calendar">
  <p class="title">{year} {monthName}</p>

  <div class="grid">
    {#each weekdays as { day, name } (day)}
      <span class="weekday" class:care={CARE_DAYS.has(day)}>{name}</span>
    {/each}

    {#each cells as date, index (index)}
      <span
        class="date"
        class:care={CARE_DAYS.has(weekdays[index % 7].day)}
        class:today={date === today.getDate()}>{date ?? ''}</span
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

  .today {
    border-radius: 50%;
    background: var(--accent);
    color: var(--surface);
  }
</style>
