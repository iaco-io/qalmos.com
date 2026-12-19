<script lang="ts">
  import forest from '#lib/pet/forest.png'
  import { pet, showPet, SIZE, walkTo } from '#lib/pet.svelte.ts'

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

  $effect(showPet)

  // a tap sends it walking there
  function tapped(event: MouseEvent & { currentTarget: HTMLElement }) {
    const box = event.currentTarget.getBoundingClientRect()
    walkTo((event.clientX - box.left) / box.width)
  }
</script>

<button type="button" class="scene" aria-label="pet" style:--forest="url({forest})" onclick={tapped}>
  <img
    class="capybara"
    {src}
    alt=""
    draggable="false"
    style:left="{pet.x}%"
    style:width="{SIZE}%"
    style:scale={pet.facing > 0 ? '-1 1' : undefined}
  />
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
  .capybara {
    image-rendering: pixelated;
  }

  .capybara {
    position: absolute;
    bottom: -1%; /* the frames keep one empty row under the feet */
  }
</style>
