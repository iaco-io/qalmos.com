<script lang="ts">
  import { Archive, FolderPlus, Inbox, Trash2 } from '@lucide/svelte'
  import FolderPopup from './FolderPopup.svelte'
  import { count, folders, reorderFolders, type List } from '#lib/data.svelte.ts'
  import { Reorder, lifting } from '#lib/reorder.svelte.ts'
  import { doubleTap } from '#lib/gestures.ts'
  import { paint } from '#lib/colors.ts'
  import { view } from '#lib/ui.svelte.ts'
  import { droplet } from '#lib/droplet.ts'
  import { Glide } from '#lib/glide.svelte.ts'
  import GlideIndicator from './GlideIndicator.svelte'

  // in place of the week while a list is shown: inbox | the task folders | archive, trash (as icons)
  // (with no folders yet: inbox, archive, trash | a new folder)
  const all = folders()

  // the selected tab scrolls into view (a new folder lands at the end)
  function showSelected(bar: HTMLElement) {
    $effect(() => {
      void [view.list, all.rows.length]
      bar
        .querySelector('[aria-selected="true"]')
        ?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' })
    })
  }

  let popup: FolderPopup
  const opened = (id: List) => (view.list = id)
  const removed = (id: List) => view.list === id && (view.list = 'inbox')

  // the pill of a coloured tab takes its colour (deepened in light mode, as on the swipe buttons)
  const deep = (color: string) => `color-mix(in srgb, ${color} var(--ink), black)`
  const COLORS = $derived<Record<string, string>>({
    inbox: deep('var(--blue)'),
    archive: deep('var(--purple)'),
    trash: deep('var(--red)'),
    ...Object.fromEntries(
      all.rows.filter((folder) => folder.color).map((folder) => [folder.id, deep(paint(folder.color)!)])
    )
  })
  const glide = new Glide()

  // the folders, moved by hand along the bar (a long press, let go where it was: edit it); the one lifted is
  // shown (so no other tab keeps the highlight meanwhile)
  const moving = new Reorder(
    () => all.rows,
    (rows) => reorderFolders(rows),
    { still: (folder) => popup.edit(folder), lift: (folder) => (view.list = folder.id) }
  )

  // a tap shows the list; a folder's second tap, soon after, edits it
  const twice = doubleTap()
  function pick(event: MouseEvent & { currentTarget: HTMLButtonElement }, list: List) {
    droplet(event.currentTarget.querySelector('.pill')!)
    view.list = list
    const folder = all.rows.find((row) => row.id === list)
    if (folder && twice(folder.id)) popup.edit(folder)
  }
</script>

{#snippet create()}
  <button type="button" class="tab new" aria-label="new folder" onclick={() => popup.create()}>
    <span class="pill"><FolderPlus size={18} strokeWidth={1.5} aria-hidden="true" /></span>
  </button>
{/snippet}

{#snippet tab(list: List, label: string, icon?: typeof Inbox, color?: string, movable = false, named?: string)}
  <button
    type="button"
    role="tab"
    data-id={movable ? list : undefined}
    class="tab"
    class:colored={color}
    data-color={named}
    style:--tab-color={color}
    style:--chip-color={color}
    aria-selected={view.list === list}
    aria-label={icon ? label : undefined}
    onclick={(event) => pick(event, list)}
  >
    <span class="pill">
      {#if icon}
        {@const Icon = icon}
        <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
      {:else}
        <span class="label">{label}</span>
      {/if}
      {#if count(list)}<span class="count">{count(list)}</span>{/if}
    </span>
  </button>
{/snippet}

<div
  class="folderbar"
  data-scroll
  role="tablist"
  class:moving={all.rows.some((folder) => folder.id === lifting.id)}
  style:--indicator={COLORS[view.list as string]}
  {@attach glide.follow('[aria-selected="true"] .pill', () => [
    view.list,
    moving.rows.map((folder) => folder.id).join(),
    lifting.id
  ])}
  {@attach showSelected}
  {@attach moving.attach}
>
  <GlideIndicator {glide} />
  {@render tab('inbox', 'inbox', Inbox, 'var(--blue)')}
  {#if all.rows.length}
    <!-- inbox | the folders, then a new one | archive, trash -->
    <span class="divider" aria-hidden="true"></span>
    {#each moving.rows as folder (folder.id)}
      {@render tab(folder.id, folder.name ?? '', undefined, paint(folder.color), true, folder.color ?? undefined)}
    {/each}
    {@render create()}
    <span class="divider" aria-hidden="true"></span>
    {@render tab('archive', 'archive', Archive, 'var(--purple)')}
    {@render tab('trash', 'trash', Trash2, 'var(--red)')}
  {:else}
    <!-- no folders yet: inbox, archive, trash | a new folder -->
    {@render tab('archive', 'archive', Archive, 'var(--purple)')}
    {@render tab('trash', 'trash', Trash2, 'var(--red)')}
    <span class="divider" aria-hidden="true"></span>
    {@render create()}
  {/if}
</div>

<FolderPopup bind:this={popup} type="folder" oncreate={opened} onremove={removed} />

<style>
  /* scrolls sideways when the folders don't fit; the extra room around it (taken back
     by the negative margin) keeps the gliding pill's bounce and the droplet from being clipped */
  .folderbar {
    position: relative;
    display: flex;
    gap: var(--space-1);
    /* reaches the screen's sides (no clipping), the pills keep their place */
    margin: -4px calc(-1 * var(--space-3));
    padding: 4px var(--space-3);
    overflow-x: auto;
    scrollbar-width: none;
  }

  .tab {
    position: relative;
    flex-shrink: 0;
    padding: 0;
    border: none;
    background: none;
    color: color-mix(in srgb, var(--text) 75%, transparent);
    font: inherit;
    cursor: pointer;
  }

  .new {
    color: var(--text-muted);
  }

  /* how many entries the list holds, small at the pill's end */
  .count {
    font-size: 0.65rem;
    font-weight: 550;
    font-variant-numeric: tabular-nums;
    opacity: 0.75;
  }

  /* the lists apart from the folders */
  .divider {
    flex-shrink: 0;
    align-self: center;
    width: 1px;
    height: 1.25rem;
    background: color-mix(in srgb, var(--text-muted) 35%, transparent);
  }

  .pill {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.35rem;
    height: 2.25rem;
    padding: 0 var(--space-3);
    border-radius: 999px;
    font-size: 0.85rem;
    font-weight: 450;
    transition: color 0.2s;
  }

  /* layers as in the weekbar: glass (0) < gliding indicator (1) < label (2) */
  .pill::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 0;
    border-radius: 999px;
    background: color-mix(in srgb, var(--glass) 25%, transparent);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
  }

  .pill > :global(*) {
    position: relative;
    z-index: 2;
  }

  .tab[aria-selected='true'] .pill {
    z-index: 2;
    color: var(--on-forest);
  }

  .tab[aria-selected='true'] .pill::before {
    background: transparent;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }

  /* a folder moved by hand: the selected one's highlight goes along with it (on its copy, a pill of glass or of
     the highlight's colour), and comes back to it once it's let go */
  .folderbar.moving > :global(.indicator) {
    opacity: 0;
    transition: none;
  }

  :global(.lifted).tab {
    background: none !important;
    box-shadow: none;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }

  :global(.lifted).tab .pill {
    box-shadow: 0 6px 24px rgb(0 0 0 / 0.25);
  }

  :global(.lifted).tab[aria-selected='true'] .pill {
    background: var(--indicator, var(--forest));
  }

  .colored {
    color: color-mix(in srgb, var(--tab-color) var(--ink), black);
  }

  .colored[aria-selected='true'] .pill {
    color: var(--bg);
  }

  /* black on the dark theme and white on the light one would vanish: there, the text takes the page's own
     colour, and the pill a thin ring in (a lifted shade of) the folder's colour */
  .colored[data-color='black'] {
    color: light-dark(color-mix(in srgb, var(--tab-color) var(--ink), black), var(--text));
  }

  .colored[data-color='white'] {
    color: light-dark(var(--text), color-mix(in srgb, var(--tab-color) var(--ink), black));
  }

  .colored[data-color='black'] .pill {
    box-shadow: inset 0 0 0 1px light-dark(transparent, #4a4a4a);
  }

  .colored[data-color='white'] .pill {
    box-shadow: inset 0 0 0 1px light-dark(#cfcfcf, transparent);
  }

  .colored[data-color='black'][aria-selected='true'] .pill {
    color: light-dark(var(--bg), var(--text));
  }

  .colored[data-color='white'][aria-selected='true'] .pill {
    color: light-dark(var(--text), var(--bg));
  }

  @media (hover: hover) and (pointer: fine) {
    .tab:not([aria-selected='true']):hover .pill::before {
      background: color-mix(in srgb, var(--tab-color, var(--accent)) 15%, var(--glass));
    }
  }

  /* while pressed, buttons light up too (on touch as well) */
  .tab:not([aria-selected='true']):active .pill::before {
    background: color-mix(in srgb, var(--tab-color, var(--accent)) 15%, var(--glass));
  }
</style>
