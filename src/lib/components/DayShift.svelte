<script lang="ts">
  import { setContext, type Snippet } from 'svelte';

  // tells what's inside which day (or list) it shows, relative to the selected one (the sliding neighbours: -1, +1)
  let { shift, children }: { shift: number; children: Snippet } = $props();
  // svelte-ignore state_referenced_locally
  setContext('day-shift', shift);
</script>

{@render children()}
