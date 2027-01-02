<script module lang="ts">
  // open from anywhere (the agenda's send step); shown by the layout, over everything
  export const sharing = $state({ open: false })
</script>

<script lang="ts">
  import { Droplets, ImagePlus, Salad, Send, Soup } from '@lucide/svelte'
  import Muscle from '#lib/icons/Muscle.svelte'
  import Sleep from '#lib/icons/Sleep.svelte'
  import { Scale } from '@lucide/svelte'
  import Sheet from './Sheet.svelte'

  // a photo (or video) of the day, with some of its numbers over it, to share

  let photo = $state<string | null>(null)
  let video = $state(false)
  function pick(event: Event & { currentTarget: HTMLInputElement }) {
    const file = event.currentTarget.files?.[0]
    if (!file) return
    photo = URL.createObjectURL(file)
    video = file.type.startsWith('video/')
  }

  // the day's numbers (placeholders for now); each shown on the photo or not
  const stats = $state([
    { label: 'weight', icon: Scale, value: '72', unit: 'kg', color: 'var(--text)', on: true },
    { label: 'exercise', icon: Muscle, value: '45', unit: 'min', color: 'var(--green)', on: true },
    {
      label: 'meals',
      icon: Soup,
      value: '2',
      unit: '/3',
      color: 'color-mix(in srgb, var(--orange) 70%, var(--red))',
      on: true
    },
    { label: 'macros', icon: Salad, value: '', unit: '', color: 'var(--orange)', on: true },
    { label: 'sleep', icon: Sleep, value: '7:40', unit: 'h', color: 'var(--purple)', on: true },
    { label: 'water', icon: Droplets, value: '1.9', unit: 'l', color: 'var(--blue)', on: false }
  ])
  const MACROS = [
    ['F', '28', 'g'],
    ['C', '210', 'g'],
    ['P', '96', 'g'],
    ['F', '64', 'g']
  ]
</script>

<Sheet class="share" onclosed={() => (sharing.open = false)}>
  {#snippet heading()}<h1><Send size={20} strokeWidth={1.75} aria-hidden="true" />share</h1>{/snippet}
  <div class="content">
    <!-- the picture: the photo (or a soft placeholder), the numbers down its left side -->
    <div class="frame">
      {#if photo && video}
        <!-- svelte-ignore a11y_media_has_caption -->
        <video src={photo} autoplay loop muted playsinline></video>
      {:else if photo}
        <img src={photo} alt="" />
      {/if}
      <div class="left">
        <p class="day">2027-002 • jan-02</p>
        <ul class="stats">
          {#each stats.filter((stat) => stat.on) as stat (stat.label)}
            <li style:--tint={stat.color}>
              <stat.icon size={16} strokeWidth={1.9} aria-hidden="true" />
              {#if stat.label === 'macros'}
                <span class="macros">
                  {#each MACROS as [letter, grams, unit], i (i)}
                    <span class="macro"><small>{letter}</small>{grams}<small>{unit}</small></span>
                  {/each}
                </span>
              {:else}
                <span>{stat.value}<small>{stat.unit}</small></span>
              {/if}
            </li>
          {/each}
        </ul>
        <p class="brand">qalm⦿s</p>
      </div>
    </div>

    <!-- which numbers show -->
    <div class="choose">
      {#each stats as stat (stat.label)}
        <button type="button" style:--tint={stat.color} aria-pressed={stat.on} onclick={() => (stat.on = !stat.on)}>
          <stat.icon size={16} strokeWidth={1.75} aria-hidden="true" />{stat.label}
        </button>
      {/each}
    </div>
  </div>
  {#snippet footer()}
    <div class="actions">
      <label class="pick" aria-label="photo or video">
        <ImagePlus size={22} strokeWidth={1.75} aria-hidden="true" />
        <input type="file" accept="image/*,video/*" onchange={pick} />
      </label>
      <button type="button" class="send" aria-label="share">
        <Send size={22} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  {/snippet}
</Sheet>

<style>
  /* the title, as in settings and about */
  h1 {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0;
    font-size: 1.25rem;
    font-weight: 600;
  }

  .content {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) 0 var(--space-3);
  }

  /* a story's shape: 9 by 16 */
  .frame {
    position: relative;
    width: min(100%, 20rem);
    aspect-ratio: 9 / 16;
    overflow: hidden;
    border-radius: 1.25rem;
    background:
      radial-gradient(circle at 30% 20%, #f7c59f 0, transparent 45%),
      radial-gradient(circle at 80% 70%, #6b8f71 0, transparent 50%),
      linear-gradient(160deg, #e08e6d, #3d5a4a 70%, #1d2b24);
  }

  .frame img,
  .frame video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .day {
    margin: 0;
    font-size: 0.8rem;
    font-weight: var(--weight-light);
    opacity: 0.85;
  }

  /* the numbers, down the left side, in the middle */
  .left {
    position: absolute;
    top: 50%;
    left: var(--space-3);
    translate: 0 -50%;
    color: #fff;
  }

  .left .day {
    margin: 0 0 var(--space-2) 0.2rem;
  }

  .left .brand {
    margin: var(--space-2) 0 0 0.2rem;
  }

  .stats {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-1);
    margin: 0;
    color: #fff;
    padding: 0;
    list-style: none;
  }

  .stats li {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.3rem 0.65rem;
    border-radius: 1.1rem;
    background: rgb(255 255 255 / 0.16);
    backdrop-filter: blur(12px);
    font-size: 0.9rem;
    font-variant-numeric: tabular-nums;
  }

  .stats li :global(svg) {
    color: color-mix(in srgb, var(--tint) 70%, #fff);
  }

  small {
    margin-left: 0.1em;
    font-size: 0.7em;
    opacity: 0.8;
  }

  /* one line per macro, inside the same pill */
  .macros {
    display: flex;
    flex-direction: column;
    padding: 0.15rem 0;
    line-height: 1.35;
  }

  .macro small:first-child {
    display: inline-block;
    width: 1em;
    margin: 0;
  }

  .brand {
    margin: 0;
    font-size: 0.8rem;
    font-weight: var(--weight-light);
    opacity: 0.8;
  }

  .choose {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--space-1);
  }

  .choose button {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.4rem 0.8rem;
    border: none;
    border-radius: 999px;
    background: none;
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  .choose button[aria-pressed='true'] {
    background: color-mix(in srgb, var(--tint) 18%, transparent);
    color: var(--text);
  }

  .choose button[aria-pressed='true'] :global(svg) {
    color: var(--tint);
  }

  .actions {
    display: flex;
    justify-content: center;
    gap: var(--space-3);
    padding: var(--space-3);
  }

  .pick,
  .send {
    display: grid;
    place-items: center;
    width: 3.25rem;
    height: 3.25rem;
    border: none;
    border-radius: 50%;
  }

  .pick {
    background: color-mix(in srgb, var(--text) 8%, transparent);
    color: var(--text);
  }

  .pick input {
    display: none;
  }

  .send {
    background: color-mix(in srgb, var(--blue) 80%, var(--bg));
    color: #fff;
  }
</style>
