import { syntaxTree } from '@codemirror/language'
import type { Range } from '@codemirror/state'
import { Decoration, EditorView, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from '@codemirror/view'

// markdown as it reads: the marks (# ** _ ~~ ` > and a link's address) step aside, except on the lines
// the cursor is on, where they show to be edited; a bullet list's "-" becomes a dot, "---" a thin rule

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

const hidden = Decoration.replace({})
const rule = Decoration.replace({ widget: new Rule() })
const bullet = Decoration.replace({ widget: new Bullet() })
const quote = Decoration.line({ class: 'cm-quote' })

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
            marks.push(hidden.range(node.from, node.to))
            break
          case 'CodeMark': // inline code's backticks (a code block's fences stay)
            if (parent === 'InlineCode') marks.push(hidden.range(node.from, node.to))
            break
          case 'LinkMark':
          case 'URL': // [text](address): only the text shows
            if (parent === 'Link') marks.push(hidden.range(node.from, node.to))
            break
          case 'ListMark': // "- " of a bullet list (not of a checklist)
            if (node.node.parent?.parent?.name === 'BulletList' && !node.node.nextSibling?.name.startsWith('Task'))
              marks.push(bullet.range(node.from, node.to))
            break
        }
      }
    })
  return Decoration.set(marks, true)
}

export const livePreview = [
  ViewPlugin.fromClass(
    class {
      decorations: DecorationSet
      constructor(view: EditorView) {
        this.decorations = decorate(view)
      }
      update(update: ViewUpdate) {
        if (update.docChanged || update.viewportChanged || update.selectionSet || update.focusChanged)
          this.decorations = decorate(update.view)
      }
    },
    { decorations: (plugin) => plugin.decorations }
  ),
  EditorView.baseTheme({
    '.cm-bullet': { color: 'var(--text-muted)' },
    '.cm-rule': {
      display: 'inline-block',
      width: '100%',
      verticalAlign: 'middle',
      borderTop: '1px solid var(--border)'
    },
    '.cm-quote': { borderLeft: '2px solid var(--border)', paddingLeft: 'calc(var(--space-2) + 0.5rem) !important' }
  })
]
