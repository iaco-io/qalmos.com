<script lang="ts">
  import { LoaderCircle } from '@lucide/svelte'

  // a list or grid waiting for its rows: a small turning circle. it fades in after a moment, so a quick
  // answer doesn't flash it
</script>

<span class="loading" aria-label="loading" role="status">
  <LoaderCircle size={20} strokeWidth={1.75} aria-hidden="true" />
</span>

<style>
  .loading {
    display: grid;
    place-items: center;
    padding: var(--space-3);
    color: var(--text-muted);
    opacity: 0;
    animation: appear 0.2s 0.3s forwards;
  }

  .loading :global(svg) {
    animation: turn 0.8s linear infinite;
  }

  @keyframes appear {
    to {
      opacity: 1;
    }
  }

  @keyframes turn {
    to {
      rotate: 1turn;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .loading :global(svg) {
      animation: none;
    }
  }
</style>
