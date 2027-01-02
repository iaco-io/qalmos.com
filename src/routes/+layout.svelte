<script lang="ts">
  import DayShift from '#lib/components/DayShift.svelte'
  import '../app.css'
  import type { Snippet } from 'svelte'
  import { page } from '$app/state'
  import { resolve } from '$app/paths'
  import MenuBar from '#lib/components/MenuBar.svelte'
  import InputBar from '#lib/components/InputBar.svelte'
  import CalPetBar from '#lib/components/CalPetBar.svelte'
  import TabBar from '#lib/components/TabBar.svelte'
  import { day, shiftDay, keepToday, view, keyboard, search, noteSearch, SEARCH_FROM } from '#lib/ui.svelte.ts'
  import { sameDay } from '#lib/dates.ts'
  import { on } from 'svelte/events'
  import { listen } from '#lib/gestures.ts'
  import { Carousel } from '#lib/carousel.svelte.ts'
  import { listOrder } from '#lib/data.svelte.ts'
  import { onStart } from '#lib/update.ts'
  import { keep } from '#lib/stored.ts'
  import { goto } from '$app/navigation'
  import { home, welcomed } from '#lib/welcome.ts'
  import Editor, { editor } from '#lib/components/Editor.svelte'
  import Settings, { settings } from '#lib/components/Settings.svelte'
  import ShareScreen, { sharing } from '#lib/components/ShareScreen.svelte'
  import DropTargets from '#lib/components/DropTargets.svelte'

  let { children }: { children: Snippet } = $props()

  const isAgenda = $derived(page.url.pathname === resolve('/agenda'))
  const isMe = $derived(page.url.pathname === resolve('/me')) // its notes: the input bar and the editor too
  const isFocus = $derived(page.url.pathname === resolve('/focus')) // its entries open in the editor too
  // a search showing what it finds (3 characters or more)
  const finding = (asked: { open: boolean; text: string }) => asked.open && asked.text.trim().length >= SEARCH_FROM
  const isWelcome = $derived(page.url.pathname === resolve('/'))

  const GAP = 16 // px between the top bar and the content, at rest

  let app: HTMLElement
  let overlap = $state(0)
  let overlapTop = $state(0)
  let height = $state<number>()
  let offset = $state(0)

  $effect(() => {
    const viewport = window.visualViewport
    if (!viewport) return

    const fit = () => {
      if (viewport.scale !== 1) return
      height = viewport.height
      offset = viewport.offsetTop
      keyboard.height = Math.max(0, Math.round(innerHeight - viewport.height - viewport.offsetTop))
    }

    return listen(on(viewport, 'resize', fit), on(viewport, 'scroll', fit))
  })

  // some iPhone browsers move the focus on mousedown, others on pointerdown: both are held
  function keepFocus(event: Event) {
    if (event.target instanceof Element && event.target.closest('button')) event.preventDefault()
  }

  const EDGE = 27 // px from the screen edges where the browser's own back/forward swipe starts

  // touch gestures for the whole app:
  // - only main pans (and anything marked data-scroll that has more to show, like the folder bar or a long
  //   text); everything else stays put, so the page itself never slides
  // - sideways moves that start at an edge never reach the browser (history back/forward)
  $effect(() => {
    let start: { x: number; y: number } | null = null

    const touchStart = (event: TouchEvent) => {
      const { clientX: x, clientY: y } = event.touches[0]
      start = x < EDGE || x > innerWidth - EDGE ? { x, y } : null
    }

    const touchMove = (event: TouchEvent) => {
      const pane = event.target instanceof Element ? event.target.closest<HTMLElement>('main, [data-scroll]') : null
      const scrolls =
        pane !== null &&
        (pane.tagName === 'MAIN' || pane.scrollHeight > pane.clientHeight || pane.scrollWidth > pane.clientWidth)
      const outsideMain = !scrolls
      const { clientX, clientY } = event.touches[0]
      const sideways = start && Math.abs(clientX - start.x) > Math.abs(clientY - start.y)
      if (outsideMain || sideways) event.preventDefault()
    }

    const touchEnd = () => (start = null)

    return listen(
      on(document, 'touchstart', touchStart, { passive: true }),
      on(document, 'touchmove', touchMove, { passive: false }),
      on(document, 'touchend', touchEnd),
      on(document, 'touchcancel', touchEnd)
    )
  })

  // on agenda, sliding main sideways drags the day with the finger, but only from empty space:
  // anything placed inside the page keeps its own touches (and swipes) to itself.
  const empty = (event: Event) =>
    event.target instanceof Element && event.target.matches('main, .track, .content, [data-empty-space]') // containers, not content
  // the days slide; while a list is shown (inbox, a folder…), the lists slide instead
  const nextList = listOrder()
  const slide = (delta: number) => (view.list ? (view.list = nextList(view.list, delta)) : shiftDay(delta))
  const carousel = new Carousel(slide, {
    canStart: (event) => !(view.overdue && !view.list) && empty(event), // the overdue entries don't slide
    distance: 80
  })

  // anywhere, a slide down that ends near the keyboard (at least DOWN px, in the bottom quarter) puts it away.
  // not while selecting text (the system then takes the touch over), on a wheel (it turns), nor for the find bar
  // (its pull down opens it, focused)
  const DOWN = 80 // px
  $effect(() => {
    let from: { x: number; y: number } | null = null
    const typing = () => {
      const focused = document.activeElement
      return focused instanceof HTMLElement && focused.matches('input, textarea, [contenteditable="true"]')
        ? focused
        : null
    }
    return listen(
      on(
        document,
        'touchstart',
        (event) => {
          const target = event.target instanceof Element ? event.target : null
          from =
            event.touches.length === 1 && typing() && !target?.closest('.wheel')
              ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
              : null
        },
        { passive: true }
      ),
      on(document, 'touchend', (event) => {
        const focused = typing()
        if (!from || !focused) return
        const { clientX, clientY } = event.changedTouches[0]
        const [dx, dy] = [clientX - from.x, clientY - from.y]
        from = null
        const selecting =
          focused instanceof HTMLTextAreaElement || focused instanceof HTMLInputElement
            ? focused.selectionStart !== focused.selectionEnd
            : getSelection()?.isCollapsed === false
        const bottom = visualViewport?.height ?? innerHeight
        if (dy > DOWN && dy > 2 * Math.abs(dx) && clientY > bottom * 0.75 && !selecting && !focused.closest('.search'))
          focused.blur()
      })
    )
  })

  // links to other sites open in a new tab, so the app itself stays put
  $effect(() => {
    const openOutside = (event: MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest('a[href]')
      if (link instanceof HTMLAnchorElement && link.origin !== location.origin) {
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
      }
    }

    return on(document, 'click', openOutside, { capture: true })
  })

  $effect(keepToday)

  // the overdue entries belong to today: another day or a list closes them
  $effect(() => {
    if (view.overdue && (view.list || !sameDay(day.selected, day.today))) view.overdue = false
  })

  // on every start: a waiting new version takes over, or the app looks for one (for the next start)
  $effect(() => void onStart())

  // once welcomed, back can still land on the welcome's address (a step it kept in the history) with the agenda
  // still showing, and so without its bars: it goes home again
  $effect(() => {
    if (isWelcome && welcomed() === 'done') goto(resolve(home()), { replaceState: true })
  })

  // left in focus, the app opens in focus again (the welcome goes there instead of the agenda)
  $effect(() => {
    if (page.route.id && page.route.id !== '/') keep('focus', page.route.id === '/focus' ? '1' : null)
  })

  $effect(() => {
    const stopPinch = (event: Event) => event.preventDefault()

    return on(document, 'gesturestart' as keyof DocumentEventMap, stopPinch)
  })

  $effect(() => {
    const blurWhenHidden = () => {
      if (document.hidden && document.activeElement instanceof HTMLElement) {
        document.activeElement.blur()
      }
    }

    return on(document, 'visibilitychange', blurWhenHidden)
  })

  $effect(() => {
    void [isAgenda, isMe] // measure again when the input bars appear or disappear

    const main = app.querySelector('main')!
    const top = app.querySelector<HTMLElement>('.top')
    const bars = [app.querySelector('.bottom'), app.querySelector('nav')].filter((bar) => bar !== null)

    const measure = () => {
      const box = main.getBoundingClientRect()
      const tops = bars.map((bar) => bar.getBoundingClientRect().top).filter((y) => y > box.top)
      overlap = tops.length ? box.bottom - Math.min(...tops) : 0
      overlapTop = top ? top.getBoundingClientRect().bottom - box.top + GAP : 0
    }

    const observer = new ResizeObserver(measure)
    for (const element of [main, ...bars, ...(top ? [top] : [])]) observer.observe(element)
    return () => observer.disconnect()
  })
</script>

<div
  class="app"
  bind:this={app}
  style:height={height ? `${height}px` : undefined}
  style:translate={offset ? `0 ${offset}px` : undefined}
  style:--overlap="{overlap}px"
  style:--overlap-top="{overlapTop}px"
  style:--keyboard="{keyboard.height}px"
>
  <!-- iOS 26+ home screen apps blur whatever sits at the top edge,
       unless an opaque fixed bar covers it; this one is clipped to (no) text,
       so iOS accepts it but nothing is painted -->
  <div class="edge"></div>

  {#if isAgenda}
    <header class="top">
      <CalPetBar />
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
            <DayShift {shift}>{@render children()}</DayShift>
          {/if}
        </div>
      {/each}
    </div>
  </main>
  <!-- gone while a search (the agenda's, or the me page's) shows what it finds -->
  {#if (isAgenda && !finding(search)) || (isMe && !finding(noteSearch))}
    <!-- tapping its buttons keeps the keyboard open, so the bar doesn't jump under the finger -->
    <div class="bottom" role="presentation" onpointerdown={keepFocus} onmousedown={keepFocus}>
      {#if isAgenda}<TabBar />{/if}
      <InputBar notes={isMe} />
    </div>
  {/if}

  {#if !isWelcome}<MenuBar />{/if}

  {#if settings.open}<Settings />{/if}
  {#if sharing.open}<ShareScreen />{/if}

  <!-- while an item is moved by hand: the trash and the archive, to drop it on -->
  <DropTargets />

  {#if (isAgenda || isMe || isFocus) && editor.entry}
    {#key editor.entry.id}<Editor entry={editor.entry} />{/key}
  {/if}
</div>

<style>
  .app {
    position: relative; /* an entry's editor covers it */
    height: 100dvh;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto 1fr auto auto;
    grid-template-areas: 'top' 'main' 'input' 'nav';
    padding: env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left);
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
    /* solid, then fades over its last bit so content shows through */
    background: linear-gradient(var(--bg) calc(100% - var(--space-3)), transparent);
  }

  /* the tab bar (the week, or the lists) sits right above the input bar */
  .bottom {
    grid-area: input;
    position: relative;
    z-index: 1;
    justify-self: center;
    width: min(100%, calc(40rem + 2 * var(--space-3)));
  }

  /* on a phone, while searching (the keyboard is up), the list gets the room: no day bar, no input bar */
  @media (max-width: 767px) {
    .app:has(:global(.search input:focus)) .bottom {
      display: none;
    }
  }

  /* wide enough, an open entry's editor sits on the right: the app makes room for it */
  @media (min-width: 900px) {
    .app {
      --editor-width: min(45%, 36rem);
    }

    .app:has(> :global(.editor:not(.full))) {
      padding-right: var(--editor-width);
    }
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
