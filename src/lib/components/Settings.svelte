<script module lang="ts">
  // whether the settings are open (over any page)
  export const settings = $state({ open: false })
</script>

<script lang="ts">
  import { ChevronRight, FileDown, FileUp, Info, SlidersHorizontal } from '@lucide/svelte'
  import Sheet from './Sheet.svelte'
  import BrowserPicker from './BrowserPicker.svelte'
  import { openLink } from '#lib/links.svelte.ts'
  import { droplet } from '#lib/droplet.ts'
  import { exportData, importData } from '#lib/data.svelte.ts'
  import { isoDay } from '#lib/dates.ts'
  import { shownNotebook } from '#lib/ui.svelte.ts'
  import { check, SAYS, updateIcon, updates, VERSION } from '#lib/version.svelte.ts'

  // the settings: a sheet, as the editor's, with a list of what can be done (about opens one more)
  let said = $state<{ import?: string; export?: string }>({}) // how the last one went
  let about = $state(false)

  // the sources of the art and data it shows (or may), as niice lists them
  const SOURCES = [
    'https://rainloaf.itch.io/capybara-sprite-sheet',
    'https://ninjikin.itch.io/trees',
    'https://ninjikin.itch.io/fruit',
    'https://awkward-berd.itch.io/fully-animated-pixel-chicken',
    'https://karsiori.itch.io/free-pixel-art-flower-pack',
    'https://pixelmochii.itch.io/mochii-plains',
    'https://rili-xl.itch.io/otter-sprite-pack',
    'https://humblepixel.itch.io/pixel-world-series-1-treasure-chest',
    'https://otterisk.itch.io/hana-caraka-livestock-fish',
    'https://opengameart.org/content/dodo-bird',
    'https://opengameart.org/node/79095',
    'https://opengameart.org/content/lpc-chicken-rework',
    'https://opengameart.org/content/lpc-cats-and-dogs',
    'https://dustdfg.itch.io/pixel-art-hedgehog',
    'https://ivoryred.itch.io/autumn-tiny-room',
    'https://glooo89.itch.io/tiny-sprites-autumn',
    'https://pop-shop-packs.itch.io/cats-pixel-asset-pack',
    'https://opengameart.org/content/lpc-crops',
    'https://opengameart.org/content/16x16-food',
    'https://opengameart.org/content/lpc-fruit-trees',
    'https://fdc.nal.usda.gov',
    'https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/nutrient-data/canadian-nutrient-file-2015-download-files.html'
  ]
  const NOTICE = [
    'this software may contain work from the sources below.',
    'some information in it is compiled from several sources and given as it is, without any warranty.',
    'health-related data is for general reference only, and is not medical advice.',
    'no copyright infringement is intended.',
    'we are not endorsed by the sources below.'
  ]
  const CONTACT = 'issue@qalmos.com' // for any issue
  let file = $state<HTMLInputElement>()
  const UpdateIcon = $derived(updateIcon())

  // a backup file: shared (a phone's sheet: save to files, send…) or, where it can't be, downloaded
  async function save() {
    const name = `qalmos-${isoDay(new Date())}.json`
    const data = await exportData()
    const backup = new File([JSON.stringify(data)], name, { type: 'application/json' })
    if (navigator.canShare?.({ files: [backup] })) {
      try {
        await navigator.share({ files: [backup] })
      } catch {
        return // put away
      }
    } else {
      const url = URL.createObjectURL(backup)
      Object.assign(document.createElement('a'), { href: url, download: name }).click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
    said.export = `${Object.values(data.data).reduce((sum, rows) => sum + rows.length, 0)} saved`
  }

  // a backup file picked, brought in
  async function load() {
    const picked = file?.files?.[0]
    if (!picked) return
    file!.value = ''
    let backup: unknown = null
    try {
      backup = JSON.parse(await picked.text())
    } catch {
      // not json: not a backup
    }
    const count = await importData(backup)
    if (count !== null) shownNotebook.id = null // the notebooks may have changed: the first one shows
    said.import = count === null ? 'not a qalmos backup' : `${count} brought in`
  }

  const tap = (event: MouseEvent & { currentTarget: HTMLElement }, action: () => void) => {
    droplet(event.currentTarget)
    action()
  }
</script>

<Sheet class="settings" onclosed={() => (settings.open = false)}>
  <div class="content">
    <h1><SlidersHorizontal size={20} strokeWidth={1.75} aria-hidden="true" />settings</h1>
    <ul>
      <li>
        <button type="button" onclick={(event) => tap(event, () => file?.click())}>
          <FileDown size={20} strokeWidth={1.75} aria-hidden="true" />import
          {#if said.import}<span class="said">{said.import}</span>{/if}
        </button>
      </li>
      <li>
        <button type="button" onclick={(event) => tap(event, save)}>
          <FileUp size={20} strokeWidth={1.75} aria-hidden="true" />export
          {#if said.export}<span class="said">{said.export}</span>{/if}
        </button>
      </li>
      <li>
        <button type="button" onclick={(event) => tap(event, () => (about = true))}>
          <Info size={20} strokeWidth={1.75} aria-hidden="true" />about
          <ChevronRight class="more" size={18} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </li>
      <li>
        <button type="button" onclick={(event) => tap(event, check)}>
          <UpdateIcon
            class={updates.status === 'checking' ? 'spinning' : undefined}
            size={20}
            strokeWidth={1.75}
            aria-hidden="true"
          />update
          <span class="said">{updates.status ? SAYS[updates.status] : `v ${VERSION}`}</span>
        </button>
      </li>
    </ul>
    <input bind:this={file} type="file" accept="application/json,.json" hidden onchange={load} />
  </div>
</Sheet>

<!-- about: a page of its own, over the settings -->
{#if about}
  <Sheet class="about" onclosed={() => (about = false)}>
    <div class="content">
      <h1><Info size={20} strokeWidth={1.75} aria-hidden="true" />about</h1>
      <p class="name">qalm⦿s</p>
      <p>living life, one breath at a time.</p>
      <p class="muted">v {VERSION}</p>

      <!-- as in niice: what it isn't, where its art and data come from, and who to write to -->
      <div class="notice">
        {#each NOTICE as line (line)}<p class="muted small">{line}</p>{/each}
      </div>
      <ul class="sources">
        {#each SOURCES as href (href)}
          <li>
            <a
              {href}
              onclick={(event) => {
                event.preventDefault()
                openLink(href)
              }}
            >
              {href}
            </a>
          </li>
        {/each}
      </ul>
      <p class="muted small">if you notice any issue, write to <a href="mailto:{CONTACT}">{CONTACT}</a>.</p>
    </div>
  </Sheet>
  <BrowserPicker />
{/if}

<style>
  .content {
    width: 100%;
    max-width: 40rem;
    margin: 0 auto;
  }

  h1 {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0 0 var(--space-3);
    font-size: 1.25rem;
    font-weight: 600;
  }

  /* a list of rows, one card */
  ul {
    margin: 0;
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: 1rem;
    background: var(--surface);
    list-style: none;
  }

  li + li {
    border-top: 1px solid var(--border);
  }

  button {
    --chip-color: var(--accent);
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    padding: var(--space-3);
    border: none;
    background: none;
    color: var(--text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  button:active {
    background: color-mix(in srgb, var(--accent) 14%, transparent);
  }

  @media (hover: hover) and (pointer: fine) {
    button:hover {
      background: color-mix(in srgb, var(--accent) 8%, transparent);
    }
  }

  button :global(svg) {
    flex: none;
    color: var(--text-muted);
  }

  /* how it went, quietly, on the right */
  .said {
    margin-left: auto;
    color: var(--text-muted);
    font-size: 0.85rem;
  }

  button :global(.more) {
    margin-left: auto;
    opacity: 0.6;
  }

  .said + :global(.more) {
    margin-left: 0;
  }

  p {
    margin: 0 0 var(--space-2);
    line-height: 1.5;
  }

  .name {
    font-size: 1.6rem;
    font-weight: 600;
  }

  .muted {
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  .small {
    font-size: 0.8rem;
  }

  .notice {
    margin-top: var(--space-4);
  }

  /* the links, on a card, one a row, cut with … when too long */
  .sources {
    margin: var(--space-2) 0 var(--space-3);
    padding: var(--space-1) var(--space-3);
  }

  .sources li {
    overflow: hidden;
    padding: var(--space-2) 0;
    font-size: 0.85rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sources a,
  .small a {
    color: color-mix(in srgb, var(--accent) 40%, var(--text));
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 0.15em;
  }

  .sources a {
    text-decoration: none; /* a list of links: plain */
  }
  button :global(.spinning) {
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to {
      rotate: 360deg;
    }
  }
</style>
