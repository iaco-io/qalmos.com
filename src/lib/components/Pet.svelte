<script lang="ts">
  import forest from '#lib/pet/forest.png';

  const images = import.meta.glob<string>('../pet/*.png', { eager: true, import: 'default' });
  const sprite = (name: string) => images[`../pet/${name}.png`];

  // animation frames; the idle ones play forth and back
  const walk = [1, 2, 3, 4, 5].map((n) => sprite(`walk-${n}`));
  const idle = [1, 4, 2, 3, 2, 4].map((n) => sprite(`idle-${n}`));

  // the scene is 100 units wide and the capybara 32; it moves 1 unit per tick
  const WORLD = 100;
  const SIZE = 32;
  const TICK = 150; // ms
  const WANDER = 0.03; // chance per idle tick of strolling somewhere new
  const IDLE_PACE = 2; // ticks per idle frame: standing still breathes slower than walking
  const IDLE_MAX = 4000 / TICK; // it never stands still for more than 4 s

  const clamp = (x: number) => Math.min(Math.max(Math.round(x), 0), WORLD - SIZE);

  let x = $state(clamp((WORLD - SIZE) / 2));
  let target = $state<number | null>(null);
  let facing = $state(-1); // the drawings face left
  let frame = $state(0);
  let still = 0; // ticks spent standing still

  const src = $derived(
    target === null
      ? idle[Math.floor(frame / IDLE_PACE) % idle.length]
      : walk[frame % walk.length],
  );

  function tick() {
    frame++;
    if (target === null) {
      if (++still >= IDLE_MAX || Math.random() < WANDER) {
        target = clamp(Math.random() * WORLD);
        still = 0;
      }
    } else if (x === target) {
      target = null;
    } else {
      facing = Math.sign(target - x);
      x += facing;
    }
  }

  $effect(() => {
    const timer = setInterval(tick, TICK);
    return () => clearInterval(timer);
  });

  // a tap sends it walking there
  function walkTo(event: MouseEvent & { currentTarget: HTMLElement }) {
    const box = event.currentTarget.getBoundingClientRect();
    target = clamp(((event.clientX - box.left) / box.width) * WORLD - SIZE / 2);
  }
</script>

<button type="button" class="scene" aria-label="pet" style:--forest="url({forest})" onclick={walkTo}>
  <img
    class="capybara"
    {src}
    alt=""
    draggable="false"
    style:left="{x}%"
    style:width="{SIZE}%"
    style:scale={facing > 0 ? '-1 1' : undefined}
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
