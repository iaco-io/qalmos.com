<script lang="ts">
  import type { Glide } from '#lib/glide.svelte.ts';

  // the deep forest highlight behind the selected item; circle keeps it round and centered,
  // nudge drags it towards a neighbour (1 = one item to the right) while a finger is moving
  let {
    glide,
    circle = false,
    nudge = 0,
  }: { glide: Glide; circle?: boolean; nudge?: number } = $props();

  const width = $derived(circle ? Math.min(glide.width, glide.height) : glide.width);
  const height = $derived(circle ? width : glide.height);
</script>

<span
  class="indicator"
  class:visible={glide.visible}
  class:glide={glide.animate && nudge === 0}
  style:width="{width}px"
  style:height="{height}px"
  style:translate="calc({glide.x + (glide.width - width) / 2}px + {nudge} * ({glide.width}px + var(--space-1)))
    {glide.y + (glide.height - height) / 2}px"
></span>

<style>
  .indicator {
    position: absolute;
    top: 0;
    left: 0;
    border-radius: 999px;
    background: var(--forest);
    opacity: 0;
    pointer-events: none;
  }

  .visible {
    opacity: 1;
  }

  .glide {
    transition: translate 0.45s cubic-bezier(0.34, 1.3, 0.64, 1);
  }

  @media (prefers-reduced-motion: reduce) {
    .glide {
      transition: none;
    }
  }
</style>
