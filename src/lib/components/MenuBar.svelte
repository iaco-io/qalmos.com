<script lang="ts">
  import { untrack, type Component } from 'svelte'
  import { page } from '$app/state'
  import { resolve } from '$app/paths'
  import { HeartHandshake, HeartPlus, BookOpen, User, Wind } from '@lucide/svelte'
  import { droplet } from '#lib/droplet.ts'
  import { day, view } from '#lib/selected.svelte.ts'

  // again: what tapping the item does when its page is already open
  const items: { href: string; label: string; icon: Component; again?: () => void }[] = [
    { href: resolve('/ohana'), label: 'ohana', icon: HeartHandshake },
    { href: resolve('/care'), label: 'care', icon: HeartPlus },
    {
      href: resolve('/agenda'),
      label: 'agenda',
      icon: BookOpen,
      // back to today's day view
      again: () => {
        view.list = null
        day.selected = day.today
      }
    },
    { href: resolve('/me'), label: 'me', icon: User },
    { href: resolve('/focus'), label: 'focus', icon: Wind }
  ]

  let nav: HTMLElement
  let x = $state(0)
  let y = $state(0)
  let visible = $state(false)
  let glide = $state(false)

  function place(animate: boolean) {
    const icon = nav.querySelector<HTMLElement>('[aria-current="page"] .icon')
    visible = icon !== null
    if (!icon) return

    const navBox = nav.getBoundingClientRect()
    const iconBox = icon.getBoundingClientRect()
    glide = animate
    x = iconBox.left - navBox.left - nav.clientLeft
    y = iconBox.top - navBox.top - nav.clientTop
  }

  $effect(() => {
    page.url.pathname
    place(untrack(() => visible))
  })

  $effect(() => {
    const observer = new ResizeObserver(() => place(false))
    observer.observe(nav)
    return () => observer.disconnect()
  })
</script>

<nav bind:this={nav}>
  <span class="indicator" class:visible class:glide style:translate="{x}px {y}px"></span>

  {#each items as item (item.href)}
    <a
      href={item.href}
      title={item.label}
      draggable="false"
      aria-current={page.url.pathname === item.href ? 'page' : undefined}
      onclick={(event) => {
        droplet(event.currentTarget.querySelector('.icon')!)
        if (page.url.pathname === item.href) item.again?.()
      }}
    >
      <span class="icon">
        <item.icon size={20} strokeWidth={1.5} aria-hidden="true" />
      </span>
      <span class="label">{item.label}</span>
    </a>
  {/each}
</nav>

<style>
  nav {
    grid-area: nav;
    position: relative;
    display: grid;
    isolation: isolate;
    grid-template-columns: repeat(5, 1fr);
    padding-bottom: env(safe-area-inset-bottom);
  }

  /* glass that reaches a little above the bar and fades in from transparent,
     so the content scrolling under it melts into it, like at the top of the page */
  nav::before {
    content: '';
    position: absolute;
    inset: -0.75rem 0 0;
    z-index: -1;
    /* frosted glass tinted with the page background (so it is invisible over empty space,
       in light and dark), growing more opaque towards the bottom of the screen */
    background: linear-gradient(
      color-mix(in srgb, var(--bg) 55%, transparent),
      color-mix(in srgb, var(--bg) 92%, transparent)
    );
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    -webkit-mask-image: linear-gradient(transparent, black 0.75rem);
    mask-image: linear-gradient(transparent, black 0.75rem);
    pointer-events: none;
  }

  a {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.125rem;
    padding: var(--space-1) 0;
    color: var(--text-muted);
    text-decoration: none;
    font-size: 0.7rem;
    line-height: 1.2;
    transition: color 0.3s;
  }

  a[aria-current='page'] {
    color: var(--accent);
  }

  .icon {
    position: relative;
    display: grid;
    place-items: center;
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
  }

  .indicator {
    position: absolute;
    top: 0;
    left: 0;
    width: 2rem;
    height: 2rem;
    border: 1px solid var(--accent-border);
    border-radius: 50%;
    background: var(--glass-accent);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    opacity: 0;
    pointer-events: none;
  }

  .indicator.visible {
    opacity: 1;
  }

  .indicator.glide {
    transition: translate 0.45s cubic-bezier(0.34, 1.3, 0.64, 1);
  }

  @media (prefers-reduced-motion: reduce) {
    .indicator.glide {
      transition: none;
    }
  }

  @media (max-width: 767px) {
    /* while typing in the input bar or an entry's screen (the keyboard is up), not in a popup:
       left up, the bar's glass shows behind the keyboard's toolbar */
    :global(.app:has(.field input:focus, .screen textarea:focus)) nav {
      display: none;
    }
  }

  @media (min-width: 768px) {
    nav {
      grid-template-columns: none;
      grid-auto-rows: min-content;
      align-content: center;
      gap: var(--space-2);
      padding: var(--space-2);
      border-right: 1px solid var(--border);
    }

    /* on the side the glass stays a plain panel */
    nav::before {
      inset: 0;
      background: var(--glass);
      -webkit-mask-image: none;
      mask-image: none;
    }

    .label {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }

  /* with a mouse, a page's icon lights up in mint */
  @media (hover: hover) and (pointer: fine) {
    a:not([aria-current='page']):hover .icon {
      background: color-mix(in srgb, var(--accent) 15%, transparent);
    }

    a:not([aria-current='page']):hover {
      color: var(--accent);
    }
  }

  /* while pressed, buttons light up too (on touch as well) */
  a:not([aria-current='page']):active .icon {
    background: color-mix(in srgb, var(--accent) 15%, transparent);
  }

  a:not([aria-current='page']):active {
    color: var(--accent);
  }
</style>
