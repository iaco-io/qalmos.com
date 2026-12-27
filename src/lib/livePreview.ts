import { syntaxTree } from '@codemirror/language'
import { BLACK, colorAt, WHITE } from './highlight.ts'
import { openLink } from './links.svelte.ts'
import { StateEffect, StateField, type Range } from '@codemirror/state'
import { Decoration, EditorView, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from '@codemirror/view'

// markdown as it reads: the marks (# ** _ ~~ == ++ || ` > and a link's address) step aside, except on the
// lines the cursor is on, where they show to be edited; a ||spoiler|| hides its words under twinkling stars
// (tapped, its line is edited, so they show); a bullet list's "-" becomes a dot, "---" a thin rule, a
// checklist's "[ ]" a box to tick, and links open with a tap

class Bullet extends WidgetType {
  eq() {
    return true
  }
  toDOM() {
    const dot = document.createElement('span')
    dot.className = 'cm-bullet'
    dot.textContent = '•'
    return dot
  }
}

// a "---" line, drawn as a thin rule
class Rule extends WidgetType {
  eq() {
    return true
  }
  toDOM() {
    const line = document.createElement('span')
    line.className = 'cm-rule'
    return line
  }
}

// a checklist's "[ ]" or "[x]", drawn as a box that ticks itself (it swaps the text between the two)
class Box extends WidgetType {
  constructor(readonly checked: boolean) {
    super()
  }
  eq(other: Box) {
    return other.checked === this.checked
  }
  toDOM(view: EditorView) {
    const box = document.createElement('span')
    box.className = 'cm-box'
    box.role = 'checkbox'
    box.ariaChecked = String(this.checked)
    // the check is always there (hidden while empty): an empty box would sit on another baseline, lower
    box.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>'
    // a tap ticks it, without moving the cursor or bringing up the keyboard: on a phone the touch's end is
    // taken (left alone, the browser would go on to focus the text under it), a mouse only clicks
    const tick = () => {
      const at = view.posAtDOM(box)
      view.dispatch({ changes: { from: at + 1, to: at + 2, insert: this.checked ? ' ' : 'x' } })
    }
    box.addEventListener('mousedown', (event) => event.preventDefault())
    box.addEventListener('touchend', (event) => {
      event.preventDefault()
      tick()
    })
    box.addEventListener('click', tick)
    return box
  }
  ignoreEvent() {
    return true
  }
}

const hidden = Decoration.replace({})
const done = Decoration.mark({ class: 'cm-done' })
const task = Decoration.line({ class: 'cm-task' })
const number = Decoration.mark({ class: 'cm-number' })
const rule = Decoration.replace({ widget: new Rule() })
const bullet = Decoration.replace({ widget: new Bullet() })
const quote = Decoration.line({ class: 'cm-quote' })
const spoiler = Decoration.mark({ class: 'cm-spoiler' })

// spoilers tapped open: their starts, kept through edits (a tap opens one; the next tap is a tap on its text).
// they hide again once the cursor goes to another line, or the notes are left
const reveal = StateEffect.define<number>()
const conceal = StateEffect.define<null>()
const revealed = StateField.define<readonly number[]>({
  create: () => [],
  update(open, transaction) {
    let next = transaction.docChanged ? open.map((at) => transaction.changes.mapPos(at)) : open
    const doc = transaction.newDoc
    if (transaction.selection) {
      const line = doc.lineAt(transaction.newSelection.main.head)
      next = next.filter((at) => at >= line.from && at <= line.to)
    }
    for (const effect of transaction.effects) {
      if (effect.is(reveal)) next = [...next, effect.value]
      if (effect.is(conceal)) next = []
    }
    return next
  }
})
// a link to tap, to its address (one without a scheme, like "www.…", goes over https)
// (a [named](link) is underlined, an address alone isn't: it already looks like one)
const link = (address: string, named = false) =>
  Decoration.mark({
    class: named ? 'cm-link cm-named' : 'cm-link',
    attributes: { 'data-href': /^[a-z][\w+.-]*:/i.test(address) ? address : `https://${address}` }
  })

// pixel stars (square dots) in the page's colour, twinkling over a spoiler's band: drawn as the band's own
// background (not over it), so they follow it onto every line it wraps to. two sets, twinkling in turn
const LIGHT = '#fafafa' // the page's colour (as --bg)
const DARK = '#0a0a0a'
const stars =
  (dots: [number, number][], delay: number) =>
  (color: string, still = false) =>
    `url("data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' width='22' height='14' shape-rendering='crispEdges'><g fill='${color}' opacity='0.5'>${
        still
          ? ''
          : `<animate attributeName='opacity' values='0.15;0.9;0.15' dur='4.8s' begin='${delay}s' repeatCount='indefinite'/>`
      }${dots.map(([x, y]) => `<rect x='${x}' y='${y}' width='2' height='2'/>`).join('')}</g></svg>`
    )}")`
const STARS = [
  stars(
    [
      [2, 3],
      [13, 8],
      [19, 2]
    ],
    0
  ),
  stars(
    [
      [7, 10],
      [16, 4],
      [0, 11]
    ],
    -2.4
  )
]
const band = 'color-mix(in srgb, var(--text) 82%, var(--bg))'
const spoilerLook = (color: string, still = false) => ({
  background: `${STARS.map((set) => set(color, still)).join(', ')}, ${band}`,
  backgroundSize: '22px 14px, 22px 14px, auto'
})

function decorate(view: EditorView): DecorationSet {
  const { state } = view
  // the lines the cursor (or a selection) is on, while editing
  const editing = new Set<number>()
  if (view.hasFocus)
    for (const range of state.selection.ranges) {
      const last = state.doc.lineAt(range.to).number
      for (let line = state.doc.lineAt(range.from).number; line <= last; line++) editing.add(line)
    }
  const shown = (from: number) => editing.has(state.doc.lineAt(from).number)
  // a mark with the space after it (as "# " or "> ")
  const withSpace = (to: number) => (state.doc.sliceString(to, to + 1) === ' ' ? to + 1 : to)

  const marks: Range<Decoration>[] = []
  for (const { from, to } of view.visibleRanges)
    syntaxTree(state).iterate({
      from,
      to,
      enter: (node) => {
        const parent = node.node.parent?.name
        if (node.name === 'Blockquote') {
          for (let line = state.doc.lineAt(node.from).number; line <= state.doc.lineAt(node.to).number; line++)
            marks.push(quote.range(state.doc.line(line).from))
          return
        }
        // a highlight, mint or in its emoji's colour (the emoji shows only while its line is edited)
        if (node.name === 'Highlight') {
          const start = node.from + 2
          const end = node.to - 2
          const pick = colorAt(state.doc.sliceString(start, Math.min(start + 3, end)))
          const color = pick?.color ?? 'var(--accent)'
          if (end > start)
            marks.push(
              Decoration.mark({
                // black and white get a clearer edge: one or the other nearly vanishes into the page
                class: color === BLACK || color === WHITE ? 'cm-highlight cm-edged' : 'cm-highlight',
                attributes: { style: `--highlight: ${color}` }
              }).range(start, end)
            )
          if (pick && !shown(node.from)) marks.push(hidden.range(start, start + pick.length))
          // (its "==" marks are hidden below, with the others)
        }
        // a checklist's box shows on every line, the one being edited too (to be tapped); a ticked one's text fades
        if (node.name === 'TaskMarker') {
          const checked = state.doc.sliceString(node.from + 1, node.to - 1).toLowerCase() === 'x'
          marks.push(Decoration.replace({ widget: new Box(checked) }).range(node.from, node.to))
          const line = state.doc.lineAt(node.from)
          marks.push(task.range(line.from))
          if (checked && node.to < line.to) marks.push(done.range(withSpace(node.to), line.to))
          return
        }
        // a numbered list's numbers are mint, on every line
        if (node.name === 'ListMark' && node.node.parent?.parent?.name === 'OrderedList')
          marks.push(number.range(node.from, node.to))
        if (shown(node.from)) return
        switch (node.name) {
          case 'HeaderMark':
          case 'QuoteMark':
            marks.push(hidden.range(node.from, withSpace(node.to)))
            break
          case 'HorizontalRule':
            marks.push(rule.range(node.from, node.to))
            break
          case 'EmphasisMark':
          case 'StrikethroughMark':
          case 'HighlightMark':
          case 'UnderlineMark':
          case 'SpoilerMark':
            marks.push(hidden.range(node.from, node.to))
            break
          case 'Spoiler':
            if (node.to - node.from > 4 && !state.field(revealed).includes(node.from))
              marks.push(spoiler.range(node.from + 2, node.to - 2))
            break
          case 'CodeMark': // inline code's backticks (a code block's fences stay)
            if (parent === 'InlineCode') marks.push(hidden.range(node.from, node.to))
            break
          case 'Link': {
            const address = node.node.getChild('URL')
            if (address)
              marks.push(link(state.doc.sliceString(address.from, address.to), true).range(node.from, node.to))
            break
          }
          case 'LinkMark':
          case 'URL': // [text](address): only the text shows; an address alone is itself the link
            if (parent === 'Link') marks.push(hidden.range(node.from, node.to))
            else if (node.name === 'URL')
              marks.push(link(state.doc.sliceString(node.from, node.to)).range(node.from, node.to))
            break
          case 'ListMark': // "- " of a bullet list becomes a dot; a checklist's goes (its box is enough)
            if (node.node.nextSibling?.name === 'Task') marks.push(hidden.range(node.from, withSpace(node.to)))
            else if (node.node.parent?.parent?.name === 'BulletList') marks.push(bullet.range(node.from, node.to))
            break
        }
      }
    })
  return Decoration.set(marks, true)
}

// a tap on a link (off the line being edited) opens it, without moving the cursor or bringing up the keyboard;
// a finger that slid (scrolling) opens nothing
const SLID = 10 // px
let touched: { x: number; y: number } | null = null
const linkAt = (event: Event) => (event.target as Element).closest?.('.cm-link')?.getAttribute('data-href')
const links = EditorView.domEventHandlers({
  touchstart: (event) => {
    touched = { x: event.touches[0].clientX, y: event.touches[0].clientY }
  },
  touchend: (event) => {
    const href = linkAt(event)
    const touch = event.changedTouches[0]
    if (!href || !touched || Math.hypot(touch.clientX - touched.x, touch.clientY - touched.y) > SLID) return false
    event.preventDefault()
    openLink(href)
    return true
  },
  mousedown: (event) => {
    const href = linkAt(event)
    if (!href) return false
    event.preventDefault()
    openLink(href)
    return true
  }
})

export const livePreview = [
  revealed,
  EditorView.focusChangeEffect.of((_, focusing) => (focusing ? null : conceal.of(null))),
  // a tap on a hidden spoiler opens it (and goes no further: no cursor yet)
  EditorView.domEventHandlers({
    mousedown(event, view) {
      const band = event.target instanceof Element ? event.target.closest('.cm-spoiler') : null
      if (!band) return false
      view.dispatch({ effects: reveal.of(view.posAtDOM(band) - 2) })
      event.preventDefault()
      return true
    }
  }),
  links,
  ViewPlugin.fromClass(
    class {
      decorations: DecorationSet
      constructor(view: EditorView) {
        this.decorations = decorate(view)
      }
      update(update: ViewUpdate) {
        const opened = update.state.field(revealed) !== update.startState.field(revealed)
        if (update.docChanged || update.viewportChanged || update.selectionSet || update.focusChanged || opened)
          this.decorations = decorate(update.view)
      }
    },
    { decorations: (plugin) => plugin.decorations }
  ),
  EditorView.baseTheme({
    // lists and rules in shades of mint
    '.cm-bullet': { color: 'color-mix(in srgb, var(--accent) 75%, transparent)' },
    '.cm-number, .cm-number *': { color: 'var(--accent) !important', opacity: '1 !important' },
    '.cm-box': {
      display: 'inline-grid',
      placeItems: 'center',
      width: '1em',
      height: '1em',
      marginRight: '0.1em',
      verticalAlign: '0', // its middle level with the letters' (between lowercase and capitals)
      border: '1.5px solid var(--text-muted)',
      borderRadius: '0.25em',
      boxSizing: 'border-box',
      color: 'var(--accent)',
      cursor: 'pointer'
    },
    // ticked: filled, its check cut out of the color
    '.cm-box[aria-checked="true"]': {
      borderColor: 'var(--accent)',
      background: 'var(--accent)',
      color: 'var(--surface) !important'
    },
    '.cm-box svg': { width: '0.75em', height: '0.75em', visibility: 'hidden' },
    '.cm-box[aria-checked="true"] svg': { visibility: 'visible' },
    // a soft wash of the colour, with a faint edge (so white shows on light, and black on dark)
    '.cm-highlight': {
      background: 'color-mix(in srgb, var(--highlight) 38%, transparent)',
      boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--highlight) 55%, var(--border))',
      borderRadius: '0.2em',
      padding: '0 0.12em'
    },
    // a link, plain or [named](link): underlined, in the text's colour with a little green
    '.cm-link': {
      cursor: 'pointer',
      textDecoration: 'underline',
      textDecorationThickness: '1px',
      textUnderlineOffset: '0.15em'
    },
    '.cm-link, .cm-link *': { color: 'color-mix(in srgb, var(--accent) 40%, var(--text)) !important' },
    '.cm-edged': { boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--text) 45%, transparent)' },
    '.cm-task': { paddingBlock: '2px' }, // a checklist's lines a little apart
    // a ticked one: faded (not struck through), its links too
    '.cm-done, .cm-done *': { color: 'color-mix(in srgb, var(--text-muted) 55%, transparent) !important' },
    '.cm-rule': {
      display: 'inline-block',
      width: '100%',
      verticalAlign: 'middle',
      borderTop: '1px solid color-mix(in srgb, var(--accent) 50%, var(--border))'
    },
    // a spoiler: its words hidden in a dark (light, in dark mode) band, where pixel stars fade in and out
    // (two sets, in turn)
    '.cm-spoiler': {
      borderRadius: '0.25em',
      boxDecorationBreak: 'clone',
      WebkitBoxDecorationBreak: 'clone',
      cursor: 'pointer',
      ...spoilerLook(LIGHT)
    },
    '.cm-spoiler, .cm-spoiler *': { color: 'transparent !important' },
    '@media (prefers-color-scheme: dark)': { '.cm-spoiler': spoilerLook(DARK) },
    '@media (prefers-reduced-motion: reduce)': { '.cm-spoiler': spoilerLook(LIGHT, true) },
    '@media (prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)': {
      '.cm-spoiler': spoilerLook(DARK, true)
    },
    // the bar a little left of the text around it, the quote's words where they were
    '.cm-quote': {
      marginLeft: 'calc(var(--space-2) - 0.35rem)',
      borderLeft: '2px solid var(--border)',
      paddingLeft: '0.95rem !important'
    }
  })
]
