<script lang="ts">
  import '../app.css';
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import MenuBar from '#lib/components/MenuBar.svelte';
  import InputBar from '#lib/components/InputBar.svelte';

  let { children }: { children: Snippet } = $props();

  const showInput = $derived(page.url.pathname === resolve('/agenda'));

  let app: HTMLElement;
  let overlap = $state(0);
  let height = $state<number>();
  let offset = $state(0);

  $effect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;

    const fit = () => {
      if (viewport.scale !== 1) return;
      height = viewport.height;
      offset = viewport.offsetTop;
    };

    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    return () => {
      viewport.removeEventListener('resize', fit);
      viewport.removeEventListener('scroll', fit);
    };
  });

  $effect(() => {
    const stopPanOutsideMain = (event: TouchEvent) => {
      if (!(event.target instanceof Element && event.target.closest('main'))) {
        event.preventDefault();
      }
    };

    app.addEventListener('touchmove', stopPanOutsideMain, { passive: false });
    return () => app.removeEventListener('touchmove', stopPanOutsideMain);
  });

  $effect(() => {
    const stopPinch = (event: Event) => event.preventDefault();

    document.addEventListener('gesturestart', stopPinch);
    return () => document.removeEventListener('gesturestart', stopPinch);
  });

  $effect(() => {
    const blurWhenHidden = () => {
      if (document.hidden && document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    };

    document.addEventListener('visibilitychange', blurWhenHidden);
    return () => document.removeEventListener('visibilitychange', blurWhenHidden);
  });

  $effect(() => {
    showInput; // measure again when the input bar appears or disappears

    const main = app.querySelector('main')!;
    const bars = [app.querySelector('form'), app.querySelector('nav')].filter((bar) => bar !== null);

    const measure = () => {
      const box = main.getBoundingClientRect();
      const tops = bars.map((bar) => bar.getBoundingClientRect().top).filter((top) => top > box.top);
      overlap = tops.length ? box.bottom - Math.min(...tops) : 0;
    };

    const observer = new ResizeObserver(measure);
    [main, ...bars].forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  });
</script>

<div
  class="app"
  bind:this={app}
  style:height={height ? `${height}px` : undefined}
  style:translate={offset ? `0 ${offset}px` : undefined}
  style:--overlap="{overlap}px"
>
  <main>
    <div class="content">
      {@render children()}
    </div>
  </main>
  {#if showInput}
    <InputBar />
  {/if}
  <MenuBar />
</div>

<style>
  .app {
    height: 100dvh;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 1fr auto auto;
    grid-template-areas: 'main' 'input' 'nav';
    padding: env(safe-area-inset-top) env(safe-area-inset-right) 0
      env(safe-area-inset-left);
  }

  main {
    grid-column: main;
    grid-row: 1 / -1;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .content {
    min-height: calc(100% + 1px);
    display: grid;
    place-items: center;
    padding: var(--space-3);
    padding-bottom: calc(var(--overlap) + 150px);
  }

  @media (min-width: 768px) {
    .app {
      grid-template-columns: auto minmax(0, 1fr);
      grid-template-rows: 1fr auto;
      grid-template-areas:
        'nav main'
        'nav input';
    }
  }
</style>
