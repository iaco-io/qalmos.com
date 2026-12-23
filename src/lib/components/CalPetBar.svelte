<script lang="ts">
  import Calendar from './Calendar.svelte'
  import PetSide from './PetSide.svelte'
  import { day, shiftMonth } from '#lib/ui.svelte.ts'
</script>

<section class="calpetbar">
  <Calendar selected={day.selected} onpick={(date) => (day.selected = date)} onmonth={shiftMonth} />
  <PetSide snow />
</section>

<style>
  /* the same room on both sides (16px from the screen edge, with the header's own padding) */
  .calpetbar {
    display: flex;
    gap: var(--space-1);
    margin-bottom: var(--space-3);
    padding: 0 var(--space-2);
  }
</style>
