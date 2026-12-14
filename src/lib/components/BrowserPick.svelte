<script lang="ts">
  import Ask from './Ask.svelte'
  import { pick, picking } from '#lib/browser.svelte.ts'

  // the first link tapped asks which browser links open in, from then on
</script>

<Ask open={picking.href !== null} onclose={() => (picking.href = null)}>
  <p>open links in</p>
  <div class="browsers">
    <button type="button" onclick={() => pick('brave')}>brave</button>
    <button type="button" class="main" onclick={() => pick('firefox')}>firefox</button>
    <button type="button" onclick={() => pick('safari')}>safari</button>
  </div>
</Ask>

<style>
  /* firefox in the middle and bigger, the other two beside it */
  .browsers {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
  }

  button {
    padding: var(--space-2) var(--space-3);
    border: none;
    border-radius: 999px;
    background: color-mix(in srgb, var(--text-muted) 10%, transparent);
    color: var(--text);
    font: inherit;
    font-size: 0.85rem;
    cursor: pointer;
  }

  .main {
    padding: var(--space-3) 1.25rem;
    background: color-mix(in srgb, var(--accent) 18%, var(--surface));
    color: var(--accent);
    font-size: 1.05rem;
  }

  button:active {
    background: color-mix(in srgb, var(--accent) 24%, transparent);
  }
</style>
