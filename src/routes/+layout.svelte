<script lang="ts">
  import '../app.css';
  import type { Snippet } from 'svelte';
  import { fade } from 'svelte/transition';
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import MenuBar from '#lib/components/MenuBar.svelte';
  import InputBar from '#lib/components/InputBar.svelte';
  import CalPetBar from '#lib/components/CalPetBar.svelte';
  import TabBar from '#lib/components/TabBar.svelte';
  import { shiftDay } from '#lib/selected.svelte.ts';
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

  $effect(() => {
    const stopPanOutsideMain = (event: TouchEvent) => {
      if (!(event.target instanceof Element && event.target.closest('main'))) {
        event.preventDefault();
      }
    };

    app.addEventListener('touchmove', stopPanOutsideMain, { passive: false });
    return () => app.removeEventListener('touchmove', stopPanOutsideMain);
  });

  // block the browser's own edge swipe (history back/forward) everywhere in the app;
  // taps that start at the edge still work
  $effect(() => {
    let tap: { x: number; y: number; moved: boolean } | null = null;

    const touchStart = (event: TouchEvent) => {
      const { clientX: x, clientY: y } = event.touches[0];
      if (x >= EDGE && x <= innerWidth - EDGE) return;
      event.preventDefault();
      tap = { x, y, moved: false };
    };

    const touchMove = (event: TouchEvent) => {
      if (!tap) return;
      const { clientX, clientY } = event.touches[0];
      if (Math.hypot(clientX - tap.x, clientY - tap.y) > 10) tap.moved = true;
    };

    const touchEnd = () => {
      if (tap && !tap.moved) {
        const below = document.elementsFromPoint(tap.x, tap.y).find((el) => !el.classList.contains('guard'));
        (below as HTMLElement | undefined)?.click();
      }
      tap = null;
    };

    document.addEventListener('touchstart', touchStart, { passive: false });
    document.addEventListener('touchmove', touchMove, { passive: true });
    document.addEventListener('touchend', touchEnd);
    return () => {
      document.removeEventListener('touchstart', touchStart);
      document.removeEventListener('touchmove', touchMove);
      document.removeEventListener('touchend', touchEnd);
    };
  });

  // green glow shown while sliding in from an edge
  let glow = $state<{ side: -1 | 1; strength: number } | null>(null);

  // on agenda, sliding in from the left or right edge changes the day
  $effect(() => {
    if (!isAgenda) return;

    let start: { x: number; y: number; side: -1 | 1 } | null = null;

    const touchStart = (event: TouchEvent) => {
      const { clientX: x, clientY: y } = event.touches[0];
      start = x < EDGE ? { x, y, side: -1 } : x > innerWidth - EDGE ? { x, y, side: 1 } : null;
    };

    const touchMove = (event: TouchEvent) => {
      if (!start) return;
      const inward = (event.touches[0].clientX - start.x) * -start.side;
      glow = { side: start.side, strength: Math.min(1, Math.max(0, inward / (innerWidth / 2))) };
    };

    const touchEnd = (event: TouchEvent) => {
      if (!start) return;
      const { clientX, clientY } = event.changedTouches[0];
      const dx = clientX - start.x;
      const dy = clientY - start.y;
      const inward = Math.sign(dx) === -start.side;
      if (inward && Math.abs(dx) > DISTANCE && Math.abs(dx) > Math.abs(dy)) shiftDay(start.side);
      start = null;
      glow = null;
    };

    const touchCancel = () => {
      start = null;
      glow = null;
    };

    window.addEventListener('touchstart', touchStart, { passive: true });
    window.addEventListener('touchmove', touchMove, { passive: true });
    window.addEventListener('touchend', touchEnd);
    window.addEventListener('touchcancel', touchCancel);
    return () => {
      window.removeEventListener('touchstart', touchStart);
      window.removeEventListener('touchmove', touchMove);
      window.removeEventListener('touchend', touchEnd);
      window.removeEventListener('touchcancel', touchCancel);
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

  <div class="guard left" aria-hidden="true"></div>
  <div class="guard right" aria-hidden="true"></div>

  {#if glow}
    <div
      class="glow"
      class:right={glow.side === 1}
      style:opacity={glow.strength * 0.3}
      transition:fade={{ duration: 200 }}
    ></div>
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

  /* invisible strips that keep edge swipes away from the browser */
  .guard {
    display: none;
    position: fixed;
    top: 0;
    bottom: 0;
    z-index: 30;
    width: 24px;
    touch-action: none;
  }

  .guard.left {
    left: 0;
  }

  .guard.right {
    right: 0;
  }

  @media (pointer: coarse) {
    .guard {
      display: block;
    }
  }

  .glow {
    position: fixed;
    inset: 0;
    z-index: 5;
    background: linear-gradient(to right, var(--accent), transparent 50%);
    pointer-events: none;
  }

  .glow.right {
    background: linear-gradient(to left, var(--accent), transparent 50%);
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
