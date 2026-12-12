<script lang="ts">
  import { Archive, Check, FolderPen, FolderPlus, Inbox, Trash2, Undo2 } from '@lucide/svelte';
  import { flushSync } from 'svelte';
  import { hold } from '#lib/hold.ts';
  import Ask from '#lib/components/Ask.svelte';
  import { addFolder, folders, listCounts, removeFolder, renameFolder, type FolderId, type List } from '#lib/data.svelte.ts';
  import { view } from '#lib/selected.svelte.ts';
  import { droplet } from '#lib/droplet.ts';
  import { Glide } from '#lib/glide.svelte.ts';
  import GlideIndicator from './GlideIndicator.svelte';

  // in place of the week while a list is shown: inbox | the task folders | archive, trash (as icons)
  // (with no folders yet: inbox, archive, trash | a new folder)
  const all = folders();
  const count = listCounts();

  // the selected tab scrolls into view (a new folder lands at the end)
  function showSelected(bar: HTMLElement) {
    $effect(() => {
      void [view.list, all.rows.length];
      bar.querySelector('[aria-selected="true"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
    });
  }

  const NAME = 16; // characters in a folder's name: it stays a small pill

  // the folder dialog: a new folder, or one being edited (renamed, or deleted)
  let naming = $state(false);
  let editing = $state<FolderId | null>(null);
  let name = $state('');

  let confirming = $state(false); // "delete folder?" asked, after its trash button
  let saved = $state(''); // the folder's name as it is (while editing it)

  let field = $state<HTMLInputElement>();

  // the popup opens with its field focused: on a tap, at once, so a phone shows its keyboard
  function open() {
    naming = true;
    flushSync();
    field?.focus();
  }

  function edit(folder: { id: FolderId; name: string | null }) {
    editing = folder.id;
    saved = folder.name ?? '';
    name = folder.name ?? '';
    open();
  }

  function close() {
    naming = false;
    confirming = false;
    editing = null;
    name = '';
  }

  async function save() {
    if (editing) renameFolder(editing, name);
    else {
      const id = await addFolder(name);
      if (id) view.list = id;
    }
    close();
  }

  function remove() {
    if (!editing) return;
    if (view.list === editing) view.list = 'inbox';
    removeFolder(editing);
    close();
  }

  // the pill of a coloured tab takes its colour (deepened in light mode, as on the swipe buttons)
  const deep = (color: string) => `color-mix(in srgb, ${color} var(--ink), black)`;
  const COLORS: Record<string, string> = {
    inbox: deep('var(--blue)'),
    archive: deep('var(--purple)'),
    trash: deep('var(--red)')
  };
  const glide = new Glide();

  function pick(event: MouseEvent & { currentTarget: HTMLButtonElement }, list: List) {
    droplet(event.currentTarget.querySelector('.pill')!);
    view.list = list;
  }
</script>

{#snippet create()}
  <button type="button" class="tab new" aria-label="new folder" onclick={() => open()}>
    <span class="pill"><FolderPlus size={18} strokeWidth={1.5} aria-hidden="true" /></span>
  </button>
{/snippet}

{#snippet tab(list: List, label: string, icon?: typeof Inbox, color?: string, onhold?: () => void)}
  <button
    type="button"
    role="tab"
    class="tab"
    class:colored={color}
    style:--tab-color={color}
    style:--chip-color={color}
    aria-selected={view.list === list}
    aria-label={icon ? label : undefined}
    onclick={(event) => pick(event, list)}
    {@attach onhold && hold(onhold)}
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
  style:--indicator={COLORS[view.list as string]}
  {@attach glide.follow('[aria-selected="true"] .pill', () => [view.list, all.rows.length])}
  {@attach showSelected}
>
  <GlideIndicator {glide} />
  {@render tab('inbox', 'inbox', Inbox, 'var(--blue)')}
  {#if all.rows.length}
    <!-- inbox | the folders, then a new one | archive, trash -->
    <span class="divider" aria-hidden="true"></span>
    {#each all.rows as folder (folder.id)}
      {@render tab(folder.id, folder.name ?? '', undefined, undefined, () => edit(folder))}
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

<Ask open={naming} onclose={close}>
  {#if confirming}
    <p>delete folder?</p>
    <p class="named">{saved}</p>
    <div class="answers">
      <button type="button" class="no" aria-label="back" onclick={() => (confirming = false)}><Undo2 size={20} /></button>
      <button type="button" class="yes" aria-label="delete the folder" onclick={remove}><Trash2 size={20} /></button>
    </div>
  {:else}
    {#if editing}
      <button type="button" class="corner" aria-label="delete the folder…" onclick={() => (confirming = true)}>
        <Trash2 size={19} />
      </button>
    {/if}
    <p class="icon" aria-label={editing ? 'edit the folder' : 'new folder'}>
      {#if editing}<FolderPen size={24} strokeWidth={1.5} />{:else}<FolderPlus size={24} strokeWidth={1.5} />{/if}
    </p>
    <form
      onsubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <input bind:this={field} bind:value={name} maxlength={NAME} enterkeyhint="done" aria-label="the folder's name" />
      <div class="answers">
        <button type="button" class="no" aria-label="back" onclick={close}><Undo2 size={20} /></button>
        <button type="submit" class="ok" aria-label={editing ? 'rename the folder' : 'create the folder'}><Check size={20} /></button>
      </div>
    </form>
  {/if}
</Ask>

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

  .icon {
    color: var(--text-muted);
  }

  /* deleting a folder: tucked in the popup's top left corner */
  .corner {
    position: absolute;
    top: var(--space-2);
    left: var(--space-2);
    display: grid;
    place-items: center;
    width: 2.5rem;
    height: 2.5rem;
    border: none;
    border-radius: 50%;
    background: color-mix(in srgb, var(--red) 14%, transparent);
    color: color-mix(in srgb, var(--red) var(--ink), black);
    cursor: pointer;
  }

  .corner:active {
    background: color-mix(in srgb, var(--red) 24%, transparent);
  }

  @media (hover: hover) and (pointer: fine) {
    .corner:hover {
      background: color-mix(in srgb, var(--red) 24%, transparent);
    }
  }

  input {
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

  input:focus {
    outline: 2px solid color-mix(in srgb, var(--accent) 50%, transparent);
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

  /* layers as in the tabbar: glass (0) < gliding indicator (1) < label (2) */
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

  .colored {
    color: color-mix(in srgb, var(--tab-color) var(--ink), black);
  }

  .colored[aria-selected='true'] .pill {
    color: var(--bg);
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
