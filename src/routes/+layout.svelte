<script lang="ts">
  import '../app.css';
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import MenuBar from '#lib/components/MenuBar.svelte';
  import InputBar from '#lib/components/InputBar.svelte';
  import CalPetBar from '#lib/components/CalPetBar.svelte';
  import TabBar from '#lib/components/TabBar.svelte';
  import { shiftDay, edgeSwipe } from '#lib/selected.svelte.ts';
  import { EDGE, DISTANCE } from '#lib/swipe.ts';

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
  // - on agenda, sliding in from the left or right edge changes the day
  //   (except on the tabbar and calendar, which slide whole weeks and months)
  $effect(() => {
    let start: { x: number; y: number; side: -1 | 1; day: boolean } | null = null;

    const delta = (touch: Touch) => {
      const dx = touch.clientX - start!.x;
      const dy = touch.clientY - start!.y;
      return { dx, dy, sideways: Math.abs(dx) > Math.abs(dy) };
    };

    const touchStart = (event: TouchEvent) => {
      const { clientX: x, clientY: y } = event.touches[0];
      const side = x < EDGE ? -1 : x > innerWidth - EDGE ? 1 : 0;
      const onCarousel = event.target instanceof Element && event.target.closest('.tabbar, .calendar');
      start = side ? { x, y, side, day: isAgenda && !onCarousel } : null;
    };

    const touchMove = (event: TouchEvent) => {
      const outsideMain = !(event.target instanceof Element && event.target.closest('main'));
      const { dx, sideways } = start ? delta(event.touches[0]) : { dx: 0, sideways: false };
      if (outsideMain || sideways) event.preventDefault();
      // the selected pill follows the finger, at half its speed, one day at most
      if (start?.day && sideways) {
        const inward = Math.max(0, -start.side * dx);
        edgeSwipe.progress = start.side * Math.min(inward / (2 * DISTANCE), 1);
      }
    };

    const touchEnd = (event: TouchEvent) => {
      if (start?.day) {
        const { dx, sideways } = delta(event.changedTouches[0]);
        if (sideways && Math.sign(dx) === -start.side && Math.abs(dx) > DISTANCE) shiftDay(start.side);
      }
      touchCancel();
    };

    const touchCancel = () => {
      start = null;
      edgeSwipe.progress = 0;
    };

    document.addEventListener('touchstart', touchStart, { passive: true });
    document.addEventListener('touchmove', touchMove, { passive: false });
    document.addEventListener('touchend', touchEnd);
    document.addEventListener('touchcancel', touchCancel);
    return () => {
      document.removeEventListener('touchstart', touchStart);
      document.removeEventListener('touchmove', touchMove);
      document.removeEventListener('touchend', touchEnd);
      document.removeEventListener('touchcancel', touchCancel);
    };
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
  {#if isAgenda}
    <header class="top">
      <CalPetBar />
      <TabBar />
    </header>
  {/if}
  <main>
    <div class="content">
      {@render children()}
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
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .content {
    min-height: calc(100% + 1px);
    display: grid;
    place-items: center;
    padding: var(--space-3);
    padding-top: max(var(--space-3), var(--overlap-top));
    padding-bottom: calc(var(--overlap) + 150px);
  }

  .top {
    grid-area: top;
    position: relative;
    z-index: 1;
    justify-self: center;
    width: min(100%, calc(40rem + 2 * var(--space-2)));
    padding: var(--space-3) var(--space-2) 0;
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
