<script lang="ts">
  import { FRAMES } from '#lib/pet.svelte.ts'

  // the turtle's own pixels (23×17 of its 32 px drawing, room for its breath, at 1×), breathing as it idles,
  // facing the text, taking an icon's 20 px of room in a line. drawn mirrored into a canvas its size: flipped by
  // a transform (a layer of its own), the iPhone left a column of it painted as the page went
  let { size = 20 }: { size?: number } = $props()
  const PACE = 300 // ms a frame, as the pet idles
  const [X, Y, W, H] = [7, 14, 23, 17]

  function draw(canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d')!
    const images = FRAMES.turtle.idle.map((src) => Object.assign(new Image(), { src }))
    let frame = 0
    const show = () => {
      const image = images[frame]
      if (!image.complete) return void image.addEventListener('load', show, { once: true })
      context.clearRect(0, 0, W, H)
      context.setTransform(-1, 0, 0, 1, W, 0) // mirrored
      context.drawImage(image, X, Y, W, H, 0, 0, W, H)
    }
    show()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => {
      frame = (frame + 1) % images.length
      show()
    }, PACE)
    return () => clearInterval(timer)
  }
</script>

<canvas
  width={W}
  height={H}
  {@attach draw}
  style:margin-inline="{Math.floor((size - W) / 2)}px {Math.ceil((size - W) / 2)}px"
  aria-hidden="true"
></canvas>

<style>
  canvas {
    flex: none;
    width: 23px;
    height: 17px;
    image-rendering: pixelated;
  }
</style>
