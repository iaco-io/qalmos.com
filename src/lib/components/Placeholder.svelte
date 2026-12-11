<script module lang="ts">
  // set at build time (vite.config.ts): the deploy's number
  declare const __VERSION__: string;
</script>

<script lang="ts">
  // a page still to come: its name, and the app's version below
  let { title }: { title: string } = $props();
</script>

<div class="placeholder">
  <h1>{title}</h1>
  <p class="version">v {__VERSION__}</p>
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
</style>
