<script lang="ts">
  import { CARE_DAYS, weekdayLetter, weekIndex } from '#lib/week.ts';
  import { droplet } from '#lib/droplet.ts';

  const today = new Date();
  const todayIndex = weekIndex(today);

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - todayIndex + index);
    return {
      number: date.getDate(),
      letter: weekdayLetter(date.getDay()),
      care: CARE_DAYS.has(date.getDay())
    };
  });

  let selected = $state(todayIndex);
</script>

<div class="tabbar" role="tablist">
  {#each days as day, index (index)}
    <button
      type="button"
      role="tab"
      class="day"
      class:care={day.care}
      class:today={index === todayIndex}
      aria-selected={selected === index}
      onclick={(event) => {
        droplet(event.currentTarget.querySelector('.pill')!);
        selected = index;
      }}
    >
      <span class="pill">
        <span class="number">{day.number}</span>
        <span class="letter">{day.letter}</span>
      </span>
    </button>
  {/each}
</div>

<style>
  .tabbar {
    display: flex;
    gap: var(--space-1);
  }

  .day {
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
    background: var(--forest);
    color: var(--on-forest);
  }

  @media (hover: hover) {
    .day:hover .pill {
      background: color-mix(in srgb, var(--accent) 12%, var(--glass));
    }

    .day[aria-selected='true']:hover .pill {
      background: var(--forest);
    }
  }
</style>
