<script lang="ts">
  import { Globe } from '@lucide/svelte'
  import Popup from './Popup.svelte'
  import { pick, picking, type Browser } from '#lib/links.svelte.ts'
  import brave from '#lib/browsers/brave.webp'
  import orion from '#lib/browsers/orion.webp'
  import firefox from '#lib/browsers/firefox.webp'
  import safari from '#lib/browsers/safari.webp'

  // the first link tapped asks which browser links open in, from then on: firefox in the middle; at the
  // ends, orion, and the phone's own way (default)
  const BROWSERS: { name: Browser; logo?: string }[] = [
    { name: 'orion', logo: orion },
    { name: 'brave', logo: brave },
    { name: 'firefox', logo: firefox },
    { name: 'safari', logo: safari },
    { name: 'default' }
  ]
</script>

<Popup open={picking.href !== null} onclose={() => (picking.href = null)}>
  <p>open links in</p>
  <div class="browsers">
    {#each BROWSERS as browser (browser.name)}
      <button type="button" class:main={browser.name === 'firefox'} onclick={() => pick(browser.name)}>
        {#if browser.logo}<img src={browser.logo} alt="" />{:else}<Globe
            class="logo"
            size={32}
            strokeWidth={1.5}
            aria-hidden="true"
          />{/if}
        {browser.name}
      </button>
    {/each}
  </div>
</Popup>

<style>
  /* firefox in the middle and bigger, two each side: snug, to fit a small phone */
  .browsers {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
  }

  button {
    display: grid;
    justify-items: center;
    gap: var(--space-1);
    padding: var(--space-2) 0.4rem;
    border: none;
    border-radius: 1rem;
    background: color-mix(in srgb, var(--text-muted) 10%, transparent);
    color: var(--text);
    font: inherit;
    font-size: 0.75rem;
    cursor: pointer;
  }

  img,
  button :global(.logo) {
    width: 1.75rem;
    height: 1.75rem;
  }

  .main img {
    width: 2.75rem;
    height: 2.75rem;
  }

  .main {
    padding: var(--space-3) 0.6rem;
    background: color-mix(in srgb, var(--accent) 18%, var(--surface));
    color: var(--accent);
    font-size: 0.95rem;
  }

  button:active {
    background: color-mix(in srgb, var(--accent) 24%, transparent);
  }
</style>
