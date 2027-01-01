<script lang="ts">
  // fireworks over the pet: every 30 s, for 10 s, rockets go up and burst into rings of pixels, colorful, big and
  // small, falling a little as they fade. by the clock, as the snow: the agenda's and care's go off as one
  const EVERY = 30 // s
  const SHOW = 10 // s
  const WIDE = 100 // pixels across: a scene pixel is 1% of its width, as the snow's
  const COLORS = ['#ff5a5f', '#ffb13b', '#ffe66d', '#7bd389', '#5ab0ff', '#b48cff', '#ff8fd0']
  const RISE = 0.6 // s up, then the burst
  const LIFE = 1.7 // s of the burst

  // a color's darker shade, for trails
  const shade = (color: string) =>
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(parseInt(color.slice(i, i + 2), 16) * 0.5)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')

  // a fixed shuffle for each show, so a show looks the same wherever it's seen
  const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

  // a show's bursts: where, when, how big, what color
  function bursts(show: number, high: number) {
    const next = random(show + 1)
    return Array.from({ length: 12 }, (_, i) => {
      const radius = 5 + Math.floor(next() * 12) // small to big
      return {
        at: i * 0.6 + next() * 0.4, // (the last one done before the show ends)
        x: 12 + next() * 76,
        y: high * (0.15 + next() * 0.35),
        radius,
        sparks: 12 + Math.floor(radius * 1.2),
        color: COLORS[Math.floor(next() * COLORS.length)],
        second: COLORS[Math.floor(next() * COLORS.length)] // every other spark
      }
    })
  }

  function fire(canvas: HTMLCanvasElement) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const context = canvas.getContext('2d')!
    let frame = 0
    let wait: ReturnType<typeof setTimeout> | undefined

    const draw = () => {
      const now = Date.now() / 1000
      const into = now % EVERY
      if (into >= SHOW) {
        context.clearRect(0, 0, canvas.width, canvas.height)
        wait = setTimeout(draw, (EVERY - into) * 1000) // asleep till the next show
        return
      }
      const box = canvas.getBoundingClientRect()
      canvas.width = WIDE
      canvas.height = Math.max(1, Math.round((WIDE * box.height) / (box.width || 1)))
      const high = canvas.height
      for (const burst of bursts(Math.floor(now / EVERY), high)) {
        const t = into - burst.at
        if (t < 0) continue
        if (t < RISE) {
          // the rocket, and a spark behind it
          const y = high - (high - burst.y) * (t / RISE)
          context.fillStyle = '#fff3c4'
          context.fillRect(Math.round(burst.x), Math.round(y), 1, 1)
          context.fillStyle = '#a08a52'
          context.fillRect(Math.round(burst.x), Math.round(y) + 2, 1, 1)
          continue
        }
        const life = (t - RISE) / LIFE
        if (life >= 1) continue
        const out = 1 - (1 - life) ** 3 // fast, then slowing
        const fall = life * life * 4 // px
        // two rings: the outer in its color, an inner one, half as far, in its second. solid pixels only, as
        // pixel art: a trail in a darker shade, and fading by pixels going out (glittering), not see-through
        for (const [share, color, sparks] of [
          [1, burst.color, burst.sparks],
          [0.55, burst.second, Math.ceil(burst.sparks / 2)]
        ] as const) {
          for (let i = 0; i < sparks; i++) {
            const gone = life > 0.5 && ((i * 7 + Math.floor(t * 10)) % 10) / 10 < (life - 0.5) * 2
            if (gone) continue
            const angle = (i / sparks) * Math.PI * 2 + share // (the rings turned apart)
            const reach = burst.radius * share * out
            const spot = (along: number) =>
              [
                Math.round(burst.x + Math.cos(angle) * reach * along),
                Math.round(burst.y + Math.sin(angle) * reach * along + fall)
              ] as const
            if (life < 0.7) {
              context.fillStyle = shade(color)
              context.fillRect(...spot(0.7), 1, 1)
            }
            context.fillStyle = color
            context.fillRect(...spot(1), 1, 1)
          }
        }
      }
      frame = requestAnimationFrame(draw)
    }
    draw()
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(wait)
    }
  }
</script>

<canvas {@attach fire} aria-hidden="true"></canvas>

<style>
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    image-rendering: pixelated;
    pointer-events: none;
    z-index: 1;
  }
</style>
