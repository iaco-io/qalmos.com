<script lang="ts">
  import { on } from 'svelte/events'

  // a wheel of values, scrolled to the one picked; a scroll that settles picks the one in the middle
  // (its rows are --row tall; the one picked, and three quarters of each beside it, show)
  let { count, value = $bindable(), text }: { count: number; value: number; text: (index: number) => string } = $props()

  function roll(list: HTMLElement) {
    const row = () => list.firstElementChild?.clientHeight || 26
    $effect(() => {
      const top = value * row()
      if (Math.abs(list.scrollTop - top) > 1) list.scrollTo({ top })
    })
    let settling: ReturnType<typeof setTimeout> | undefined
    const off = on(list, 'scroll', () => {
      clearTimeout(settling)
      settling = setTimeout(() => {
        const picked = Math.min(Math.round(list.scrollTop / row()), count - 1)
        if (picked !== value) value = picked
      }, 120)
    })
    return () => {
      off()
      clearTimeout(settling)
    }
  }
</script>

<div class="wheel" data-scroll {@attach roll}>
  {#each { length: count }, index (index)}<span>{text(index)}</span>{/each}
</div>

<style>
  .wheel {
    height: calc(2.5 * var(--row));
    padding-block: calc(var(--row) * 0.75);
    overflow-y: auto;
    overscroll-behavior: contain;
    scroll-snap-type: y mandatory;
    scrollbar-width: none;
    touch-action: pan-y;
    --fade: linear-gradient(transparent, rgb(0 0 0 / 0.3) 25%, black 30%, black 70%, rgb(0 0 0 / 0.3) 75%, transparent);
    -webkit-mask-image: var(--fade);
    mask-image: var(--fade);
  }

  .wheel::-webkit-scrollbar {
    display: none;
  }

  .wheel span {
    display: block;
    height: var(--row);
    padding-inline: 0.2rem;
    line-height: var(--row);
    text-align: right;
    scroll-snap-align: center;
  }
</style>
