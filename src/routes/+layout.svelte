<script lang="ts">
  import '../app.css';
  import type { Snippet } from 'svelte';
  import MenuBar from '#lib/components/MenuBar.svelte';
  import InputBar from '#lib/components/InputBar.svelte';

  let { children }: { children: Snippet } = $props();
</script>

<div class="app">
  <main>
    <div class="content">
      {@render children()}
    </div>
  </main>
  <InputBar />
  <MenuBar />
</div>

<style>
  .app {
    height: 100dvh;
    display: grid;
    grid-template-rows: 1fr auto auto;
    grid-template-areas: 'main' 'input' 'nav';
    padding: env(safe-area-inset-top) env(safe-area-inset-right) 0
      env(safe-area-inset-left);
  }

  main {
    grid-area: main;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .content {
    min-height: calc(100% + 1px);
    display: grid;
    place-items: center;
    padding: var(--space-3);
  }

  @media (min-width: 768px) {
    .app {
      grid-template-columns: auto 1fr;
      grid-template-rows: 1fr auto;
      grid-template-areas:
        'nav main'
        'nav input';
    }
  }
</style>
