<script lang="ts">
  import forest from '#lib/pet/forest.png'
  import strawberry from '#lib/pet/strawberry.png'
  import { BITES, FOOD, foodAt, pet, showPet, SIZE, walkTo } from '#lib/pet.svelte.ts'

  let { snow = false }: { snow?: boolean } = $props()

  // snow: flakes of one or two of the scene's pixels (a pixel is 1% of its width), falling at their own pace,
  // drifting a little; spread by a fixed shuffle, so they look random but stay put between visits
  // by the clock: each flake is where the time says, so the agenda's and care's snow fall as one
  const shownAt = Date.now() / 1000
  const FLAKES = Array.from({ length: 24 }, (_, i) => ({
    left: (i * 37) % 100,
    size: i % 3 === 0 ? 2 : 1,
    time: 6 + ((i * 7) % 5),
    delay: -((i * 13) % 11),
    drift: (i % 2 ? 1 : -1) * (3 + (i % 4)) // px each way
  }))

  // and snow lying on the ground: a column a pixel wide, one to three pixels deep, in soft bumps
  const DRIFT = Array.from(
    { length: 100 },
    (_, x) => 1 + Math.round(1 + Math.sin(x / 4) * 0.6 + Math.sin(x / 1.7) * 0.5)
  )
  const lying = DRIFT.map((depth, x) => `M${x} ${4 - depth}h1v${depth}h-1z`).join('')

  const images = import.meta.glob<string>('../pet/*.png', { eager: true, import: 'default' })
  const sprite = (name: string) => images[`../pet/${name}.png`]

  // animation frames; the idle ones play forth and back
  const walk = [1, 2, 3, 4, 5].map((n) => sprite(`walk-${n}`))
  const idle = [1, 4, 2, 3, 2, 4].map((n) => sprite(`idle-${n}`))

  // the one pet (shared by the pages that show it): this draws it
  const IDLE_PACE = 2 // ticks per idle frame: standing still breathes slower than walking

  const src = $derived(
    pet.target === null ? idle[Math.floor(pet.frame / IDLE_PACE) % idle.length] : walk[pet.frame % walk.length]
  )

  // eating (standing, its idle frames): the strawberry goes from its side, a quarter a bite
  const bitten = $derived(`${((pet.bites ?? 0) * 100) / BITES}%`)

  $effect(showPet)

  // a tap sends it walking there
  function tapped(event: MouseEvent & { currentTarget: HTMLElement }) {
    const box = event.currentTarget.getBoundingClientRect()
    walkTo((event.clientX - box.left) / box.width)
  }
</script>

<button type="button" class="scene" aria-label="pet" style:--forest="url({forest})" onclick={tapped}>
  {#if snow}
    {#each FLAKES as flake, i (i)}
      <i
        class="flake"
        style:left="{flake.left}%"
        style:width="{flake.size}%"
        style:animation-duration="{flake.time}s"
        style:animation-delay="{flake.delay - (shownAt % flake.time)}s"
        style:--drift="{flake.drift}px"
      ></i>
    {/each}
    <svg class="lying" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true"><path d={lying} /></svg>
  {/if}
  <img
    class="capybara"
    {src}
    alt=""
    draggable="false"
    style:left="{pet.x}%"
    style:width="{SIZE}%"
    style:scale={pet.facing > 0 ? '-1 1' : undefined}
  />
  {#if pet.bites !== null}
    <img
      class="food"
      src={strawberry}
      alt=""
      draggable="false"
      style:left="{foodAt()}%"
      style:width="{FOOD}%"
      style:clip-path={pet.facing < 0 ? `inset(0 ${bitten} 0 0)` : `inset(0 0 0 ${bitten})`}
    />
  {/if}
</button>

<style>
  .scene {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    padding: 0;
    overflow: hidden;
    border: none;
    background: none;
    cursor: pointer;
  }

  .scene::before {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--forest) center / 100% no-repeat;
    opacity: 0.7;
  }

  .scene::before,
  .capybara,
  .food {
    image-rendering: pixelated;
  }

  .capybara {
    position: absolute;
    bottom: -1%; /* the frames keep one empty row under the feet */
  }

  /* a snowflake: square, soft white (pale blue on light), falling down the whole scene, past the pet */
  .flake {
    position: absolute;
    top: -2%;
    aspect-ratio: 1;
    background: light-dark(#b8c9da, #eef3f8);
    opacity: 0.85;
    z-index: 1;
    pointer-events: none;
    animation: fall linear infinite;
  }

  /* down the whole scene, swaying side to side on the way */
  @keyframes fall {
    25% {
      translate: var(--drift) 0;
    }

    75% {
      translate: calc(-1 * var(--drift)) 0;
    }

    to {
      top: 102%;
      translate: 0 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .flake {
      display: none;
    }
  }

  /* the snow on the ground, in front of the pet's feet (and the food): crisp pixels */
  .lying {
    position: absolute;
    inset: auto 0 -1px; /* a pixel past the bottom, so no sliver of the page shows under it */
    width: 100%;
    height: calc(4% + 1px);
    fill: light-dark(#c9d6e3, #e6edf4);
    shape-rendering: crispEdges;
    z-index: 1;
    pointer-events: none;
  }

  /* on the ground, in front of it */
  .food {
    position: absolute;
    bottom: 0;
    pointer-events: none;
  }
</style>
