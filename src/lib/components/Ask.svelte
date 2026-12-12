<script lang="ts">
  import type { Snippet } from 'svelte';

  // a small question over everything: shown while `open`; a tap outside (or escape) is onclose.
  // inside: <p> for the question, <p class="named"> for what it's about (up to 3 lines),
  // and <div class="answers"> with buttons .no (grey), .ok (green) or .yes (red)
  let { open, onclose, children }: { open: boolean; onclose: () => void; children: Snippet } = $props();

  let dialog: HTMLDialogElement;
  // a tap outside closes it, if it also began outside (the finger that opened it, lifting, doesn't)
  let pressedOutside = false;
  $effect(() => {
    if (open) {
      dialog.showModal();
      // the popup itself takes the focus, not its first button (which would show a focus ring)
      dialog.focus();
    }
    else dialog.close();
  });
</script>

<dialog
  bind:this={dialog}
  tabindex="-1"
  {onclose}
  onpointerdown={(event) => (pressedOutside = event.target === dialog)}
  onclick={(event) => pressedOutside && event.target === dialog && onclose()}
>
  {#if open}{@render children()}{/if}
</dialog>

<style>
  /* the question box, over a blurred page */
  dialog {
    overflow: visible; /* the calendar's loupe may float past the edge */
    padding: var(--space-3) var(--space-3) var(--space-3);
    border: 1px solid var(--border);
    border-radius: 1.25rem;
    background: var(--surface);
    color: var(--text);
    text-align: center;
  }

  dialog::backdrop {
    background: color-mix(in srgb, var(--bg) 40%, transparent);
    -webkit-backdrop-filter: blur(4px);
    backdrop-filter: blur(4px);
  }

  dialog :global(p) {
    margin: 0 0 var(--space-3);
    font-weight: var(--weight-light);
  }

  /* the title of the entry asked about, up to 3 lines */
  dialog :global(.named) {
    display: -webkit-box;
    max-width: 16rem;
    margin: calc(-1 * var(--space-2)) auto var(--space-3);
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    color: var(--text-muted);
    font-size: 0.9rem;
    overflow-wrap: anywhere;
  }

  dialog :global(.answers) {
    display: flex;
    justify-content: center;
    gap: var(--space-2);
  }

  dialog :global(.answers button) {
    display: grid;
    place-items: center;
    width: 6rem;
    height: 2.75rem;
    border: none;
    border-radius: 999px;
    cursor: pointer;
  }

  dialog :global(.no) {
    background: color-mix(in srgb, var(--text-muted) 15%, var(--surface));
    color: var(--text-muted);
  }

  dialog :global(.ok) {
    background: color-mix(in srgb, var(--accent) var(--ink), black);
    color: var(--surface);
  }

  dialog :global(.yes) {
    background: color-mix(in srgb, var(--red) var(--ink), black);
    color: var(--surface);
  }

  /* while pressed, an answer deepens */
  dialog :global(.answers button:active) {
    filter: brightness(0.9);
  }

  dialog:focus {
    outline: none;
  }
</style>
