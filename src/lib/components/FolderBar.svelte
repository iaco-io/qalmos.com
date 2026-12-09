<script lang="ts">
  import { Archive, Inbox, Trash2 } from '@lucide/svelte';
  import { folders, type List } from '#lib/data.svelte.ts';
  import { view } from '#lib/selected.svelte.ts';
  import { droplet } from '#lib/droplet.ts';
  import { Glide } from '#lib/glide.svelte.ts';
  import GlideIndicator from './GlideIndicator.svelte';

  // in place of the week while a list is shown: inbox, archive and trash (as icons), then the task folders
  const all = folders();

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

{#snippet tab(list: List, label: string, icon?: typeof Inbox, color?: string)}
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
  >
    <span class="pill">
      {#if icon}
        {@const Icon = icon}
        <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
      {:else}
        <span class="label">{label}</span>
      {/if}
    </span>
  </button>
{/snippet}

<div
  class="folderbar"
  role="tablist"
  style:--indicator={COLORS[view.list as string]}
  {@attach glide.follow('[aria-selected="true"] .pill', () => view.list)}
>
  <GlideIndicator {glide} />
  {@render tab('inbox', 'inbox', Inbox, 'var(--blue)')}
  {@render tab('archive', 'archive', Archive, 'var(--purple)')}
  {@render tab('trash', 'trash', Trash2, 'var(--red)')}
  {#each all.rows as folder (folder.id)}
    {@render tab(folder.id, folder.name ?? '')}
  {/each}
</div>

<style>
  /* scrolls sideways when the folders don't fit; the extra room around it (taken back
     by the negative margin) keeps the gliding pill's bounce and the droplet from being clipped */
  .folderbar {
    position: relative;
    display: flex;
    gap: var(--space-1);
    margin: -4px calc(-1 * var(--space-2));
    padding: 4px var(--space-2);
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

  .pill {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.35rem;
    height: 2.25rem;
    padding: 0 var(--space-3);
    border-radius: 999px;
    font-size: 0.85rem;
    font-weight: var(--weight-light);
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
</style>
