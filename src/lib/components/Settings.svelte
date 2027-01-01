<script module lang="ts">
  // whether the settings are open (over any page)
  export const settings = $state({ open: false })
</script>

<script lang="ts">
  import {
    BookOpenText,
    Check,
    ChevronRight,
    Cloud,
    FileDown,
    FileUp,
    Info,
    KeyRound,
    Minus,
    PawPrint,
    SlidersHorizontal,
    Shredder,
    Snowflake,
    Sparkles,
    Sunrise,
    Undo2,
    X
  } from '@lucide/svelte'
  import { flushSync } from 'svelte'
  import Sheet from './Sheet.svelte'
  import Popup from './Popup.svelte'
  import { isSealed, open, seal } from '#lib/backup.ts'
  import BrowserPicker from './BrowserPicker.svelte'
  import { openLink } from '#lib/links.svelte.ts'
  import { goto } from '$app/navigation'
  import { welcomeAgain } from '#lib/welcome.ts'
  import { resolve } from '$app/paths'
  import { deleteEverything, exportData, importData } from '#lib/data.svelte.ts'
  import { isoDay } from '#lib/dates.ts'
  import { shownNotebook } from '#lib/ui.svelte.ts'
  import { check, SAYS, updateIcon, updates, VERSION } from '#lib/version.svelte.ts'
  import { choosePet, chooseSky, KINDS, pets, SKIES } from '#lib/pet.svelte.ts'
  import turtle from '#lib/pet/turtle-idle-1.png'
  import capybara from '#lib/pet/idle-1.png'
  const SKY_ICONS = { nothing: Minus, snow: Snowflake, fireworks: Sparkles }

  // each pet's picture cropped to the pet itself ([x, y, width, height] in its 32 px drawing), shown at 2×
  const LOOKS = {
    turtle: { src: turtle, crop: [7, 15, 23, 16] },
    capybara: { src: capybara, crop: [4, 11, 24, 20] }
  }

  // the settings: a sheet, as the editor's, with a list of what can be done (about opens one more)
  let said = $state<{ import?: string; export?: string }>({}) // how the last one went

  // deleting everything: asked first; then the app opens again, empty
  let erasing = $state(false)
  async function erase() {
    erasing = false
    if (!(await deleteEverything())) said.export = 'not deleted'
  }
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

  // a password for the backup, asked in a popup: for an export (optional) or a sealed file being imported
  let asking = $state<'export' | 'import' | null>(null)
  let password = $state('')
  let wrong = $state(false)
  let field = $state<HTMLInputElement>()
  let sealed = '' // the picked file's text, while its password is asked
  let encrypted = $state(false) // an export: open, or encrypted (with the password)
  const LONG = 8 // characters a new password has at least (a backup's own, on import, is as it was made)

  function ask(what: 'export' | 'import') {
    asking = what
    password = ''
    wrong = false
    encrypted = false
  }

  // encrypted: its field shows, focused (on the tap, at once, so a phone shows its keyboard)
  function encrypt(yes: boolean) {
    encrypted = yes
    if (!yes) return
    flushSync()
    field?.focus()
  }

  function answer() {
    if (asking === 'export') save()
    else bring(sealed, password)
  }

  // a backup file (sealed with the password, if one was given): shared (a phone's sheet: save to files,
  // send…), downloaded where it can't be (or where the wait for the password let the tap expire)
  async function save() {
    asking = null
    const name = `qalmos-${isoDay(new Date())}.json`
    const data = await exportData()
    const key = encrypted ? password : ''
    const backup = new File([await seal(data, key)], name, { type: 'application/json' })
    const download = () => {
      const url = URL.createObjectURL(backup)
      Object.assign(document.createElement('a'), { href: url, download: name }).click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
    if (navigator.canShare?.({ files: [backup] })) {
      try {
        await navigator.share({ files: [backup] })
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'NotAllowedError')) return // put away
        download()
      }
    } else download()
    const count = Object.values(data.data).reduce((sum, rows) => sum + rows.length, 0)
    said.export = `${count} saved`
  }

  // a backup file picked: brought in, after its password if it's sealed
  async function load() {
    const picked = file?.files?.[0]
    if (!picked) return
    file!.value = ''
    const text = await picked.text()
    if (!isSealed(text)) return bring(text)
    sealed = text
    asking = 'import' // (no keyboard at once here: the file picker took the tap)
  }

  async function bring(text: string, key = '') {
    const backup = await open(text, key)
    if (backup === null && isSealed(text)) return void (wrong = true)
    asking = null
    sealed = ''
    const count = await importData(backup)
    if (count !== null) shownNotebook.id = null // the notebooks may have changed: the first one shows
    said.import = count === null ? 'error' : `${count} added`
  }
</script>

<Sheet class="settings" onclosed={() => (settings.open = false)}>
  {#snippet heading()}<h1><SlidersHorizontal size={20} strokeWidth={1.75} aria-hidden="true" />settings</h1>{/snippet}
  <div class="content">
    <ul>
      <li>
        <button type="button" onclick={() => file?.click()}>
          <FileDown size={20} strokeWidth={1.75} aria-hidden="true" />import
          {#if said.import}<span class="said">{said.import}</span>{/if}
        </button>
      </li>
      <li>
        <button type="button" onclick={() => ask('export')}>
          <FileUp size={20} strokeWidth={1.75} aria-hidden="true" />export
          {#if said.export}<span class="said">{said.export}</span>{/if}
        </button>
      </li>
      <li>
        <!-- the pet: tap the one to keep -->
        <div class="pet">
          <PawPrint size={20} strokeWidth={1.75} aria-hidden="true" />pet
          <span class="pets" role="radiogroup" aria-label="pet">
            {#each KINDS as kind (kind)}
              {@const { src, crop } = LOOKS[kind]}
              <button
                type="button"
                role="radio"
                aria-checked={pets.kind === kind}
                aria-label={kind}
                onclick={() => choosePet(kind)}
              >
                <span class="look" style:width="{crop[2] * 2}px" style:height="{crop[3] * 2}px">
                  <img {src} alt="" draggable="false" style:translate="{crop[0] * -2}px {crop[1] * -2}px" />
                </span>
              </button>
            {/each}
          </span>
        </div>
      </li>
      <li>
        <!-- over the pet: nothing, snow or fireworks -->
        <div class="pet">
          <Cloud size={20} strokeWidth={1.75} aria-hidden="true" />sky
          <span class="pets" role="radiogroup" aria-label="sky">
            {#each SKIES as sky (sky)}
              {@const Icon = SKY_ICONS[sky]}
              <button
                type="button"
                class="sky"
                role="radio"
                aria-checked={pets.sky === sky}
                aria-label={sky}
                onclick={() => chooseSky(sky)}
              >
                <Icon size={20} strokeWidth={1.75} />
              </button>
            {/each}
          </span>
        </div>
      </li>
      <li>
        <button type="button" onclick={() => (about = true)}>
          <Info size={20} strokeWidth={1.75} aria-hidden="true" />about
          <ChevronRight class="more" size={18} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </li>
      <li>
        <button type="button" onclick={check}>
          <UpdateIcon
            class={updates.status === 'checking' ? 'spinning' : undefined}
            size={20}
            strokeWidth={1.75}
            aria-hidden="true"
          />update
          <span class="said">{(updates.status && SAYS[updates.status]) || `v ${VERSION}`}</span>
        </button>
      </li>
      <li>
        <!-- the first page again, as when qalmos was new -->
        <button
          type="button"
          onclick={() => {
            settings.open = false
            welcomeAgain() // until its pages are done, qalmos opens on it
            goto(resolve('/'), { replaceState: true }) // (in place of this page: no swiping back to it)
          }}
        >
          <Sunrise size={20} strokeWidth={1.75} aria-hidden="true" />welcome
        </button>
      </li>
      <li>
        <!-- everything on this device deleted, asked first: to start clean (export a backup before) -->
        <button type="button" class="erase" onclick={() => (erasing = true)}>
          <Shredder size={20} strokeWidth={1.75} aria-hidden="true" />delete all
        </button>
      </li>
    </ul>
    <input bind:this={file} type="file" accept="application/json,.json" hidden onchange={load} />
  </div>
</Sheet>

<Popup open={asking !== null} onclose={() => (asking = null)}>
  {#if asking === 'export'}
    <!-- the backup: open (plain json), or encrypted with a password -->
    <div class="kinds" role="tablist">
      <button type="button" role="tab" aria-selected={!encrypted} onclick={() => encrypt(false)}>
        <BookOpenText size={16} strokeWidth={1.75} aria-hidden="true" />open
      </button>
      <button type="button" role="tab" aria-selected={encrypted} onclick={() => encrypt(true)}>
        <KeyRound size={16} strokeWidth={1.75} aria-hidden="true" />encrypted
      </button>
    </div>
  {:else}
    <p class="ask"><KeyRound size={18} strokeWidth={1.75} aria-hidden="true" />password</p>
  {/if}
  <form
    onsubmit={(event) => {
      event.preventDefault()
      answer()
    }}
  >
    {#if asking === 'import' || encrypted}
      <input
        bind:this={field}
        bind:value={password}
        type="text"
        placeholder="password"
        autocomplete="off"
        autocapitalize="none"
        autocorrect="off"
        spellcheck="false"
        enterkeyhint="done"
        aria-label="password"
        class:wrong
        oninput={() => (wrong = false)}
      />
    {/if}
    {#if wrong}<p class="error"><X size={16} strokeWidth={2} aria-hidden="true" />error</p>{/if}
    <div class="answers">
      <button type="button" class="no" aria-label="back" onclick={() => (asking = null)}><Undo2 size={20} /></button>
      <button
        type="submit"
        class="ok"
        aria-label={asking === 'export' ? 'save the backup' : 'import'}
        disabled={asking === 'import' ? !password : encrypted && [...password].length < LONG}
      >
        <Check size={20} />
      </button>
    </div>
  </form>
</Popup>

<Popup open={erasing} onclose={() => (erasing = false)}>
  <p class="ask"><Shredder size={18} strokeWidth={1.75} aria-hidden="true" />delete all?</p>
  <div class="answers">
    <button type="button" class="no" aria-label="back" onclick={() => (erasing = false)}><Undo2 size={20} /></button>
    <button type="button" class="yes" aria-label="delete all" onclick={erase}><Shredder size={20} /></button>
  </div>
</Popup>

<!-- about: a page of its own, over the settings -->
{#if about}
  <Sheet class="about" onclosed={() => (about = false)}>
    {#snippet heading()}<h1><Info size={20} strokeWidth={1.75} aria-hidden="true" />about</h1>{/snippet}
    <div class="content">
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
    padding-bottom: calc(env(safe-area-inset-bottom) + var(--space-4)); /* clear of the phone's edge */
  }

  h1 {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0;
    font-size: 1.25rem;
    font-weight: 600;
  }

  /* the password's field, as the folder popup's name */
  form input {
    width: 14rem;
    margin-bottom: var(--space-3);
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--border);
    border-radius: 999px;
    background: var(--bg);
    color: var(--text);
    font: inherit;
    text-align: center;
  }

  /* what's typed, in monospace (the placeholder keeps the app's font) */
  form input:not(:placeholder-shown) {
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
  }

  form input:focus {
    outline: 2px solid color-mix(in srgb, var(--accent) 50%, transparent);
  }

  form input.wrong {
    outline: 2px solid color-mix(in srgb, var(--red) 60%, transparent);
  }

  /* a word with its icon: what's asked, and a wrong password */
  .ask,
  .error {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
  }

  .ask {
    color: var(--text-muted);
  }

  .error {
    margin: calc(-1 * var(--space-2)) 0 var(--space-3);
    color: var(--red);
    font-size: 0.85rem;
  }

  /* open or encrypted: two tabs side by side, the one chosen filled (as in the move popup) */
  .kinds {
    display: flex;
    gap: 2px;
    width: 14rem;
    margin: 0 auto var(--space-3);
    padding: 2px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--text-muted) 10%, transparent);
  }

  .kinds button {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    padding: var(--space-1) 0;
    border: none;
    border-radius: 999px;
    background: none;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.85rem;
    cursor: pointer;
  }

  .kinds button[aria-selected='true'] {
    background: color-mix(in srgb, var(--text) 16%, transparent);
    color: var(--text);
  }

  .kinds button:not([aria-selected='true']):active {
    background: color-mix(in srgb, var(--accent) 18%, transparent);
  }

  .ok:disabled {
    opacity: 0.4;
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

  /* the pet's row: its two looks to choose from, the one kept lit */
  .pet {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3);
  }

  /* as tall as a line, so the row is as tall as the others */
  .pets {
    display: flex;
    gap: var(--space-1);
    margin-block: calc((1lh - 3rem) / 2);
    margin-left: auto;
  }

  .pets button {
    display: grid;
    place-items: center;
    width: 3rem;
    height: 3rem;
    padding: 0;
    border: none;
    border-radius: 0.75rem;
    background: none;
    cursor: pointer;
  }

  /* a sky's icon: grey, lit when chosen */
  .sky {
    color: var(--text-muted);
  }

  .sky[aria-checked='true'] {
    color: var(--accent);
  }

  .pets button[aria-checked='true'] {
    background: color-mix(in srgb, var(--accent) 20%, transparent);
  }

  .look {
    overflow: hidden;
  }

  .look img {
    display: block;
    width: 64px;
    max-width: none;
    image-rendering: pixelated;
  }

  li > button {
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

  /* pressed: it lights up, and grows a little */
  li > button {
    transition: scale 0.15s;
  }

  li > button:active {
    scale: 1.02;
    background: color-mix(in srgb, var(--accent) 14%, transparent);
  }

  @media (hover: hover) and (pointer: fine) {
    li > button:hover {
      background: color-mix(in srgb, var(--accent) 8%, transparent);
    }
  }

  li > button :global(svg),
  .pet > :global(svg) {
    flex: none;
    color: var(--text-muted);
  }

  /* how it went, quietly, on the right */
  .said {
    margin-left: auto;
    color: var(--text-muted);
    font-size: 0.85rem;
  }

  li > button :global(.more) {
    margin-left: auto;
    opacity: 0.6;
  }

  .said + :global(.more) {
    margin-left: 0;
  }

  .content p {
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
    margin: var(--space-3) 0;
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
  li > button :global(.spinning) {
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to {
      rotate: 360deg;
    }
  }
</style>
