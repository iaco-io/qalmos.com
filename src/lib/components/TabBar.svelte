<script lang="ts">
  import FolderBar from './FolderBar.svelte'
  import WeekBar from './WeekBar.svelte'
  import { view } from '#lib/selected.svelte.ts'

  // the space above the input bar: the week's days, or the lists in a list view (and nothing over the
  // overdue entries, which have no day of their own)
</script>

<div class="tabbar">
  {#if view.list}<FolderBar />{:else if !view.overdue}<WeekBar />{/if}
</div>

<style>
  .tabbar {
    padding: 0 var(--space-3);
    margin-bottom: var(--space-1);
  }
</style>
