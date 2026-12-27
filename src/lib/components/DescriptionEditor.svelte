<script lang="ts">
  import { keyboard } from '#lib/ui.svelte.ts'
  import { onMount, untrack } from 'svelte'
  import { EditorState } from '@codemirror/state'
  import { EditorView, keymap, placeholder as hint } from '@codemirror/view'
  import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
  import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
  import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
  import { tags } from '@lezer/highlight'
  import { livePreview } from '#lib/livePreview.ts'
  import { Highlight, Spoiler, Underline, underlined } from '#lib/highlight.ts'
  import { find as findIn, finding } from '#lib/find.ts'

  // an entry's notes, as markdown styled while typing (headings bigger, bold bold), its marks shown only on
  // the line being edited (and faint there); the text stays plain markdown
  let {
    value,
    maxlength,
    placeholder = '',
    room = 0,
    onchange
  }: {
    value: string
    maxlength: number
    placeholder?: string
    room?: number // px kept clear at the bottom (for a bar floating over it): the last line can scroll above it
    onchange: (text: string) => void
  } = $props()

  let host: HTMLElement
  let view: EditorView | undefined

  // the markdown, in the app's own look
  const look = HighlightStyle.define([
    { tag: tags.heading1, fontSize: '1.4em', fontWeight: '600' },
    { tag: tags.heading2, fontSize: '1.25em', fontWeight: '600' },
    { tag: [tags.heading3, tags.heading4, tags.heading5, tags.heading6], fontSize: '1.1em', fontWeight: '600' },
    { tag: tags.strong, fontWeight: '650' },
    { tag: tags.emphasis, fontStyle: 'italic' },
    { tag: underlined, textDecoration: 'underline', textUnderlineOffset: '0.15em' },
    { tag: tags.strikethrough, textDecoration: 'line-through', color: 'var(--text-muted)' },
    { tag: [tags.link, tags.url], color: 'color-mix(in srgb, var(--accent) 40%, var(--text))' }, // links: the text's colour, a little green
    { tag: tags.monospace, fontFamily: 'ui-monospace, monospace', fontSize: '0.9em' },
    { tag: tags.quote, color: 'color-mix(in srgb, var(--text-muted) 50%, var(--accent))', fontStyle: 'italic' },
    // the marks themselves: # ** _ > - [ ] `
    { tag: tags.processingInstruction, color: 'var(--text-muted)', opacity: '0.6' }
  ])

  // the room above the first line (and the cursor's, scrolled into view)
  const FADE = 24 // px
  const BOTTOM = untrack(() => FADE + room) // the room under the last line (set once)

  const theme = EditorView.theme({
    // as tall as its text: it scrolls with the title, in the editor's page
    '&': { background: 'none', color: 'var(--text)', fontSize: 'inherit' },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': { fontFamily: 'inherit', lineHeight: '1.5', overflow: 'visible' },
    '.cm-content': {
      padding: `${FADE}px 0 calc(${BOTTOM}px + var(--inset, env(safe-area-inset-bottom)))`,
      caretColor: 'var(--accent)'
    },
    '.cm-line': { padding: '0 var(--space-2)' },
    '.cm-placeholder': { color: 'var(--text-muted)' },
    '.cm-cursor': { borderLeftColor: 'var(--accent)' }
  })

  onMount(() => {
    view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: value,
        extensions: [
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          markdown({
            base: markdownLanguage,
            extensions: [Highlight, Underline, Spoiler, { remove: ['SetextHeading', 'IndentedCode'] }]
          }), // with checklists, strikethrough, tables, ==highlights==, ++underlines++; headings only with #, code only fenced
          syntaxHighlighting(look),
          livePreview,
          finding,
          EditorView.lineWrapping,
          hint(placeholder),
          theme,
          EditorView.scrollMargins.of(() => ({ top: FADE, bottom: BOTTOM + keyboard.height })), // clear of the keyboard
          EditorView.contentAttributes.of({
            autocapitalize: 'sentences',
            autocorrect: 'on',
            spellcheck: 'true',
            'aria-label': 'notes'
          }),
          // never longer than what can be saved
          EditorState.transactionFilter.of((change) => (change.newDoc.length > maxlength ? [] : change)),
          EditorView.updateListener.of((update) => update.docChanged && onchange(update.state.doc.toString()))
        ]
      })
    })
    // when the keyboard comes up the page gets shorter: the cursor scrolls back into view
    const editor = view
    const page = host.closest('[data-scroll]') ?? editor.scrollDOM
    const resized = new ResizeObserver(() => {
      if (!editor.hasFocus) return
      requestAnimationFrame(() =>
        editor.dispatch({ effects: EditorView.scrollIntoView(editor.state.selection.main.head, { yMargin: FADE }) })
      )
    })
    resized.observe(page)

    return () => {
      resized.disconnect()
      editor.destroy()
    }
  })

  // a change from the editorbar, run on the notes (which keep the focus, the cursor scrolled into view)
  export function format(run: (view: EditorView) => void) {
    if (!view) return
    run(view)
    view.focus()
    view.dispatch({ scrollIntoView: true })
  }

  // words found in the notes (or the next place, or the one before): how many, and which one is shown
  export const find = (change: { text: string } | { step: number }) =>
    view ? findIn(view, change) : { count: 0, current: 0 }

  // the cursor at the end of the notes, scrolled into view
  export function focusEnd() {
    if (!view) return
    const end = view.state.doc.length
    view.focus()
    view.dispatch({ selection: { anchor: end }, scrollIntoView: true })
  }
</script>

<div class="notes" bind:this={host}></div>

<style>
  .notes {
    flex: none;
    width: 100%;
    max-width: 40rem;
    margin: calc(-1 * var(--space-3)) auto 0; /* right under the title */
  }
</style>
