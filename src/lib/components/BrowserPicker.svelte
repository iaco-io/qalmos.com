<script lang="ts">
  import Popup from './Popup.svelte'
  import { pick, picking, type Browser } from '#lib/links.svelte.ts'
  import brave from '#lib/browsers/brave.webp'
  import firefox from '#lib/browsers/firefox.webp'
  import safari from '#lib/browsers/safari.webp'

  // the first link tapped asks which browser links open in, from then on: firefox in the middle
  const BROWSERS: { name: Browser; logo: string }[] = [
    { name: 'brave', logo: brave },
    { name: 'firefox', logo: firefox },
    { name: 'safari', logo: safari }
  ]
</script>

<Popup open={picking.href !== null} onclose={() => (picking.href = null)}>
  <p>open links in</p>
  <div class="browsers">
    {#each BROWSERS as browser (browser.name)}
      <button type="button" class:main={browser.name === 'firefox'} onclick={() => pick(browser.name)}>
        <img src={browser.logo} alt="" />
        {browser.name}
      </button>
    {/each}
  </div>
</Popup>

<style>
  /* firefox in the middle and bigger, the other two beside it */
  .browsers {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
  }

  button {
    display: grid;
    justify-items: center;
    gap: var(--space-1);
    padding: var(--space-2) var(--space-3);
    border: none;
    border-radius: 1rem;
    background: color-mix(in srgb, var(--text-muted) 10%, transparent);
    color: var(--text);
    font: inherit;
    font-size: 0.85rem;
    cursor: pointer;
  }

  img {
    width: 2rem;
    height: 2rem;
  }

  .main img {
    width: 3rem;
    height: 3rem;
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
