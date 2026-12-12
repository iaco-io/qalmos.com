<script lang="ts">
  // four small pies (fiber, carbs, protein, fat), each filled to its level with its letter below:
  // 0 none yet (all grey), 1 low (soft red), 2 fair (mild orange), 3 good (green)
  let { levels }: { levels: number[] } = $props();

  const NAMES = ['fiber', 'carbs', 'protein', 'fat'];
  const LETTERS = ['F', 'C', 'P', 'F'];
  const COLORS = [
    'color-mix(in srgb, var(--red) 70%, var(--surface))',
    'color-mix(in srgb, var(--orange) 80%, var(--surface))',
    'var(--green)'
  ];

  const SIZE = 9;
  const C = SIZE / 2;

  // the filled slice: from the top, clockwise, level/3 of the way round
  function slice(level: number) {
    const angle = (2 * Math.PI * level) / 3;
    const x = C + C * Math.sin(angle);
    const y = C - C * Math.cos(angle);
    return `M${C} ${C} L${C} 0 A${C} ${C} 0 ${level / 3 > 0.5 ? 1 : 0} 1 ${x} ${y} Z`;
  }
</script>

<span class="nutrition" role="img" aria-label={levels.map((level, index) => `${NAMES[index]} ${level} of 3`).join(', ')}>
  {#each levels as level, index (index)}
    <span class="nutrient" style:width="{SIZE}px">
      <svg width={SIZE} height={SIZE} viewBox="0 0 {SIZE} {SIZE}" aria-hidden="true">
        <circle cx={C} cy={C} r={C} class="empty" />
        {#if level === 3}
          <circle cx={C} cy={C} r={C} style:fill={COLORS[2]} />
        {:else if level > 0}
          <path d={slice(level)} style:fill={COLORS[level - 1]} />
        {/if}
      </svg>
      <span class="letter">{LETTERS[index]}</span>
    </span>
  {/each}
</span>

<style>
  .nutrition {
    translate: 0 3px; /* centred with the carrot beside it */
    display: flex;
    gap: 1px; /* whole pixels: the pies snap to them, and a half-pixel step made the gaps uneven */
  }

  /* each column exactly a pie wide, whatever its letter's width, so the pies are evenly spaced */
  .nutrient {
    display: grid;
    justify-items: center;
    gap: 2px;
    color: var(--text-muted);
    font-size: 0.35rem;
    font-weight: 600;
    line-height: 1;
  }

  /* a hair left, so the letters' ink sits centred under the pies */
  .letter {
    translate: -0.03em 0;
  }

  .empty {
    fill: color-mix(in srgb, var(--text-muted) 22%, transparent);
  }
</style>
