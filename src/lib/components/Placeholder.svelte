<script lang="ts">
  import { RefreshCw } from '@lucide/svelte'
  import { check, SAYS, updates, VERSION } from '#lib/version.svelte.ts'

  // a page still to come: its name, the app's version below, and a check for a newer one
  let { title }: { title: string } = $props()
</script>

<div class="placeholder">
  <h1>{title}</h1>
  <p class="version">v {VERSION}</p>
  <button
    type="button"
    class="refresh"
    class:spinning={updates.status === 'checking'}
    aria-label="look for a new version"
    onclick={check}
  >
    <RefreshCw size={18} strokeWidth={1.75} />
  </button>
  {#if updates.status}<p class="status">{SAYS[updates.status]}</p>{/if}
</div>

<style>
  .placeholder {
    display: grid;
    justify-items: center;
    gap: var(--space-1);
  }

  .version {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.8rem;
    font-variant-numeric: tabular-nums;
  }

  .refresh {
    display: grid;
    place-items: center;
    width: 2.5rem;
    height: 2.5rem;
    margin-top: var(--space-2);
    border: none;
    border-radius: 50%;
    background: color-mix(in srgb, var(--text-muted) 12%, transparent);
    color: var(--text-muted);
    cursor: pointer;
  }

  .refresh:active {
    background: color-mix(in srgb, var(--accent) 20%, transparent);
    color: var(--accent);
  }

  @media (hover: hover) and (pointer: fine) {
    .refresh:hover {
      background: color-mix(in srgb, var(--accent) 20%, transparent);
      color: var(--accent);
    }
  }

  .spinning :global(svg) {
    animation: spin 0.9s linear infinite;
  }

  @keyframes spin {
    to {
      rotate: 1turn;
    }
  }

  .status {
    max-width: 16rem;
    margin: 0;
    color: var(--text-muted);
    font-size: 0.8rem;
    text-align: center;
  }
</style>
