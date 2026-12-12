<script module lang="ts">
  // set at build time (vite.config.ts): the deploy's number
  declare const __VERSION__: string;
</script>

<script lang="ts">
  import { RefreshCw } from '@lucide/svelte';

  // a page still to come: its name, the app's version below, and a check for a newer one
  let { title }: { title: string } = $props();

  const SAYS = {
    checking: 'checking…',
    ready: 'new version ready: close qalmos and open it again',
    latest: 'this is the latest version',
    offline: "couldn't check, try again online"
  };
  let status = $state<keyof typeof SAYS | null>(null);

  // asks for a new version now; once downloaded, it waits and shows the next time qalmos opens
  async function check() {
    status = 'checking';
    try {
      const registration = await navigator.serviceWorker?.getRegistration();
      if (!registration) return void (status = 'latest');
      await registration.update();
      const next = registration.installing ?? registration.waiting;
      if (next && next.state !== 'installed') {
        await new Promise<void>((done) =>
          next.addEventListener('statechange', () => ['installed', 'redundant'].includes(next.state) && done())
        );
      }
      status = registration.waiting ? 'ready' : 'latest';
    } catch {
      status = 'offline';
    }
  }
</script>

<div class="placeholder">
  <h1>{title}</h1>
  <p class="version">v {__VERSION__}</p>
  <button type="button" class="refresh" class:spinning={status === 'checking'} aria-label="look for a new version" onclick={check}>
    <RefreshCw size={18} strokeWidth={1.75} />
  </button>
  {#if status}<p class="status">{SAYS[status]}</p>{/if}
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
