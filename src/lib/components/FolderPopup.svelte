<script lang="ts">
  import { Ban, Check, FolderPen, FolderPlus, NotebookPen, BookPlus, Trash2, Undo2 } from '@lucide/svelte'
  import { flushSync } from 'svelte'
  import Popup from './Popup.svelte'
  import {
    addFolder,
    COLORS,
    editFolder,
    removeFolder,
    type Color,
    type Folder,
    type FolderId
  } from '#lib/data.svelte.ts'
  import { paint } from '#lib/colors.ts'

  // a folder's or notebook's popup: a new one, or one being edited (its name and color, or deleted).
  // opened with create() or edit(); tells the page what was made (oncreate) or deleted (onremove)
  let {
    type,
    oncreate,
    onremove
  }: {
    type: 'folder' | 'notebook'
    oncreate?: (id: FolderId) => void
    onremove?: (id: FolderId) => void
  } = $props()

  const NAME = 16 // characters in a name: it stays a small pill

  let open = $state(false)
  let editing = $state<FolderId | null>(null)
  let name = $state('')
  let color = $state<Color | null>(null)
  let confirming = $state(false) // "delete …?" asked, after its trash button
  let saved = $state('') // the name as it is (while editing it)
  let field = $state<HTMLInputElement>()

  // it opens with its field focused: on a tap, at once, so a phone shows its keyboard
  function show() {
    open = true
    flushSync()
    field?.focus()
  }

  export function create() {
    editing = null
    name = ''
    color = null
    show()
  }

  export function edit(folder: Folder) {
    editing = folder.id
    saved = name = folder.name ?? ''
    color = folder.color
    show()
  }

  function close() {
    open = false
    confirming = false
    editing = null
    name = ''
  }

  async function save() {
    if (editing) editFolder(editing, name, color)
    else {
      const id = await addFolder(name, color, type)
      if (id) oncreate?.(id)
    }
    close()
  }

  function remove() {
    if (!editing) return
    onremove?.(editing)
    removeFolder(editing)
    close()
  }

  const New = $derived(type === 'folder' ? FolderPlus : BookPlus)
  const Pen = $derived(type === 'folder' ? FolderPen : NotebookPen)
</script>

<Popup {open} onclose={close}>
  {#if confirming}
    <p>delete {type}?</p>
    <p class="named">{saved}</p>
    <div class="answers">
      <button type="button" class="no" aria-label="back" onclick={() => (confirming = false)}>
        <Undo2 size={20} />
      </button>
      <button type="button" class="yes" aria-label="delete the {type}" onclick={remove}><Trash2 size={20} /></button>
    </div>
  {:else}
    {#if editing}
      <button type="button" class="corner" aria-label="delete the {type}…" onclick={() => (confirming = true)}>
        <Trash2 size={19} />
      </button>
    {/if}
    <p class="icon" aria-label={editing ? `edit the ${type}` : `new ${type}`}>
      {#if editing}<Pen size={24} strokeWidth={1.5} />{:else}<New size={24} strokeWidth={1.5} />{/if}
    </p>
    <form
      onsubmit={(event) => {
        event.preventDefault()
        save()
      }}
    >
      <input bind:this={field} bind:value={name} maxlength={NAME} enterkeyhint="done" aria-label="the {type}'s name" />
      <!-- its color: one of a few, or none (the last, chosen at first); tapping one keeps the keyboard up -->
      <div class="colors" role="radiogroup" aria-label="color">
        {#each [...COLORS, null] as choice (choice)}
          <button
            type="button"
            role="radio"
            class="color"
            style:--paint={paint(choice)}
            aria-checked={color === choice}
            aria-label={choice ?? 'no color'}
            onmousedown={(event) => event.preventDefault()}
            onclick={() => (color = choice)}
          >
            {#if !choice}<Ban size={16} strokeWidth={1.75} aria-hidden="true" />{/if}
          </button>
        {/each}
      </div>
      <div class="answers">
        <button type="button" class="no" aria-label="back" onclick={close}><Undo2 size={20} /></button>
        <button type="submit" class="ok" aria-label={editing ? `save the ${type}` : `create the ${type}`}>
          <Check size={20} />
        </button>
      </div>
    </form>
  {/if}
</Popup>

<style>
  .icon {
    color: var(--text-muted);
  }

  /* deleting it: tucked in the popup's top left corner */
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

  /* small circles, in two rows of 7 at most; the chosen one wears a ring */
  .colors {
    display: grid;
    grid-template-columns: repeat(7, 1.75rem);
    justify-content: center;
    gap: var(--space-2);
    margin-bottom: var(--space-3);
  }

  .color {
    display: grid;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    padding: 0;
    border: 1px solid color-mix(in srgb, var(--text) 18%, transparent);
    border-radius: 50%;
    background: var(--paint, transparent);
    color: var(--text-muted);
    cursor: pointer;
  }

  .color[aria-checked='true'] {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }

  .color:active {
    scale: 0.9;
  }
</style>
