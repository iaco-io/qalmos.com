<script lang="ts">
  import { FRAMES } from '#lib/pet.svelte.ts'

  // the turtle's own pixels (23×17 of its 32 px drawing, room for its breath, at 1×), breathing as it idles,
  // taking an icon's 20 px of room in a line; a background just its size, with nothing beyond it to clip (an
  // image clipped by its box left a column of it painted, on the iPhone, as the page went)
  let { size = 20 }: { size?: number } = $props()
  const PACE = 300 // ms a frame, as the pet idles

  const frames = FRAMES.turtle.idle
  let frame = $state(0)
  $effect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => (frame = (frame + 1) % frames.length), PACE)
    return () => clearInterval(timer)
  })
</script>

<span
  class="turtle"
  style:background-image="url({frames[frame]})"
  style:margin-inline="{Math.floor((size - 23) / 2)}px {Math.ceil((size - 23) / 2)}px"
  aria-hidden="true"
></span>

<style>
  .turtle {
    flex: none;
    width: 23px;
    height: 17px;
    background: -7px -14px / 32px no-repeat;
    image-rendering: pixelated;
    scale: -1 1; /* facing the text */
  }
</style>
