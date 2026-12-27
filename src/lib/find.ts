import { StateEffect, StateField, type Extension } from '@codemirror/state'
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view'

// finding words in the notes: every place the text is found is marked, the current one more; stepping
// through them scrolls each into view (the cursor, and the keyboard, stay as they are)
type Found = { text: string; places: { from: number; to: number }[]; current: number }

const seek = StateEffect.define<string>()
const step = StateEffect.define<number>()

// every place the text is, ignoring case
function places(doc: string, text: string) {
  if (!text) return []
  const [haystack, needle] = [doc.toLowerCase(), text.toLowerCase()]
  const found = []
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, at + needle.length))
    found.push({ from: at, to: at + needle.length })
  return found
}

const found = StateField.define<Found>({
  create: () => ({ text: '', places: [], current: 0 }),
  update(value, transaction) {
    let { text, current } = value
    for (const effect of transaction.effects) {
      if (effect.is(seek)) [text, current] = [effect.value, 0]
      if (effect.is(step)) current += effect.value
    }
    if (text === value.text && current === value.current && !transaction.docChanged) return value
    const all =
      text === value.text && !transaction.docChanged ? value.places : places(transaction.newDoc.toString(), text)
    return { text, places: all, current: all.length ? (current + all.length) % all.length : 0 }
  },
  provide: (field) =>
    EditorView.decorations.from(field, ({ places, current }): DecorationSet =>
      Decoration.set(
        places.map(({ from, to }, index) =>
          Decoration.mark({ class: index === current ? 'cm-found cm-found-current' : 'cm-found' }).range(from, to)
        )
      )
    )
})

export const finding: Extension = [
  found,
  EditorView.theme({
    '.cm-found': { borderRadius: '0.2em', background: 'color-mix(in srgb, var(--yellow) 30%, transparent)' },
    '.cm-found-current': { background: 'color-mix(in srgb, var(--yellow) 70%, transparent)' }
  })
]

// looks for the text (empty: no more marks), or steps to the next place (1) or the one before (-1);
// says how many places there are and which one is current (counted from 1; 0 when none)
export function find(view: EditorView, change: { text: string } | { step: number }) {
  view.dispatch({ effects: 'text' in change ? seek.of(change.text) : step.of(change.step) })
  const { places, current } = view.state.field(found)
  if (places.length) view.dispatch({ effects: EditorView.scrollIntoView(places[current].from, { y: 'center' }) })
  return { count: places.length, current: places.length ? current + 1 : 0 }
}
