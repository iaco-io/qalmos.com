<script lang="ts">
  import '../app.css';
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import MenuBar from '#lib/components/MenuBar.svelte';
  import InputBar from '#lib/components/InputBar.svelte';
  import CalPetBar from '#lib/components/CalPetBar.svelte';
  import TabBar from '#lib/components/TabBar.svelte';
  import { shiftDay, keepToday } from '#lib/selected.svelte.ts';
  import { EDGE } from '#lib/swipe.ts';
  import { Carousel } from '#lib/carousel.svelte.ts';

  let { children }: { children: Snippet } = $props();

  const isAgenda = $derived(page.url.pathname === resolve('/agenda'));

  const GAP = 16; // px between the top bar and the content, at rest

  let app: HTMLElement;
  let overlap = $state(0);
  let overlapTop = $state(0);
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

  // touch gestures for the whole app:
  // - only main pans; everything else stays put
  // - sideways moves that start at an edge never reach the browser (history back/forward)
  $effect(() => {
    let start: { x: number; y: number } | null = null;

    const touchStart = (event: TouchEvent) => {
      const { clientX: x, clientY: y } = event.touches[0];
      start = x < EDGE || x > innerWidth - EDGE ? { x, y } : null;
    };

    const touchMove = (event: TouchEvent) => {
      const outsideMain = !(event.target instanceof Element && event.target.closest('main'));
      const { clientX, clientY } = event.touches[0];
      const sideways = start && Math.abs(clientX - start.x) > Math.abs(clientY - start.y);
      if (outsideMain || sideways) event.preventDefault();
    };

    const touchEnd = () => (start = null);

    document.addEventListener('touchstart', touchStart, { passive: true });
    document.addEventListener('touchmove', touchMove, { passive: false });
    document.addEventListener('touchend', touchEnd);
    document.addEventListener('touchcancel', touchEnd);
    return () => {
      document.removeEventListener('touchstart', touchStart);
      document.removeEventListener('touchmove', touchMove);
      document.removeEventListener('touchend', touchEnd);
      document.removeEventListener('touchcancel', touchEnd);
    };
  });

  // on agenda, sliding main in from an edge drags the day with the finger
  // (for now the neighbouring days are copies of the current view)
  const carousel = new Carousel(shiftDay, { edgeOnly: true });

  // links to other sites open in a new tab, so the app itself stays put
  $effect(() => {
    const openOutside = (event: MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest('a[href]');
      if (link instanceof HTMLAnchorElement && link.origin !== location.origin) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
    };

    document.addEventListener('click', openOutside, true);
    return () => document.removeEventListener('click', openOutside, true);
  });

  $effect(keepToday);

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
    isAgenda; // measure again when the agenda bars appear or disappear

    const main = app.querySelector('main')!;
    const top = app.querySelector<HTMLElement>('.top');
    const bars = [app.querySelector('form'), app.querySelector('nav')].filter((bar) => bar !== null);

    const measure = () => {
      const box = main.getBoundingClientRect();
      const tops = bars.map((bar) => bar.getBoundingClientRect().top).filter((y) => y > box.top);
      overlap = tops.length ? box.bottom - Math.min(...tops) : 0;
      overlapTop = top ? top.getBoundingClientRect().bottom - box.top + GAP : 0;
    };

    const observer = new ResizeObserver(measure);
    [main, ...bars, ...(top ? [top] : [])].forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  });
</script>

<div
  class="app"
  bind:this={app}
  style:height={height ? `${height}px` : undefined}
  style:translate={offset ? `0 ${offset}px` : undefined}
  style:--overlap="{overlap}px"
  style:--overlap-top="{overlapTop}px"
>
  <!-- iOS 26+ home screen apps blur whatever sits at the top edge,
       unless an opaque fixed bar covers it; this one is clipped to (no) text,
       so iOS accepts it but nothing is painted -->
  <div class="edge"></div>

  {#if isAgenda}
    <header class="top">
      <CalPetBar />
      <TabBar />
    </header>
  {/if}
  <main {@attach isAgenda && carousel.attach}>
    <div
      class="track"
      class:sliding={carousel.sliding}
      style:translate={carousel.translate}
      ontransitionend={carousel.settle}
    >
      {#each [-1, 0, 1] as shift (shift)}
        <div class="content" aria-hidden={shift !== 0} inert={shift !== 0}>
          {#if shift === 0 || carousel.moving}
            {@render children()}
          {/if}
        </div>
      {/each}
    </div>
  </main>
  {#if isAgenda}
    <InputBar />
  {/if}


  <MenuBar />
</div>

<style>
  .app {
    height: 100dvh;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto 1fr auto auto;
    grid-template-areas: 'top' 'main' 'input' 'nav';
    padding: env(safe-area-inset-top) env(safe-area-inset-right) 0
      env(safe-area-inset-left);
  }

  main {
    grid-column: main;
    grid-row: 1 / -1;
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  /* three days side by side: previous, current, next */
  .track {
    display: flex;
    width: 300%;
    min-height: calc(100% + 1px);
  }

  .track.sliding {
    transition: translate 0.3s ease-out;
  }

  .content {
    flex: 1;
    display: grid;
    place-items: center;
    padding: var(--space-3);
    padding-top: max(var(--space-3), var(--overlap-top));
    padding-bottom: calc(var(--overlap) + 150px);
  }

  .edge {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 10;
    width: 100%;
    height: 11px; /* taller than 10px, so iOS accepts it */
    background: var(--bg);
    -webkit-background-clip: text;
    background-clip: text;
    pointer-events: none;
  }

  .top {
    grid-area: top;
    position: relative;
    z-index: 1;
    justify-self: center;
    width: min(100%, calc(40rem + 2 * var(--space-2)));
    padding: 4px var(--space-2) 0;
    /* solid down to the middle of the tabbar, then fades so content shows through */
    background: linear-gradient(var(--bg) calc(100% - 1.375rem), transparent);
  }

  @media (min-width: 768px) {
    .app {
      grid-template-columns: auto minmax(0, 1fr);
      grid-template-rows: auto 1fr auto;
      grid-template-areas:
        'nav top'
        'nav main'
        'nav input';
    }
  }
</style>
