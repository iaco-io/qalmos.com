<script lang="ts">
  import { FRAMES } from '#lib/pet.svelte.ts'

  // the turtle's own pixels (23×17 of its 32 px drawing, room for its breath, at 1×), breathing as it idles, taking an icon's 20 px
  // of room in a line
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

<!-- (whole pixels around it: a half pixel left a column of it painted on screen after it was gone) -->
<span
  class="turtle"
  style:margin-inline="{Math.floor((size - 23) / 2)}px {Math.ceil((size - 23) / 2)}px"
  aria-hidden="true"
>
  <img src={frames[frame]} alt="" draggable="false" />
</span>

<style>
  .turtle {
    flex: none;
    width: 23px;
    height: 17px;
    overflow: hidden;
    scale: -1 1; /* facing the text */
  }

  img {
    display: block;
    width: 32px;
    max-width: none;
    translate: -7px -14px;
    image-rendering: pixelated;
  }
</style>
