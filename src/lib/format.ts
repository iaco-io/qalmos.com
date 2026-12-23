import type { EditorView } from '@codemirror/view'

// the editorbar's markdown: each wraps or marks what's selected (or the line the cursor is on), and taps
// again undo it

// what starts a line: a heading, a quote, a list item or a task (only one of them at a time)
const LEAD = /^(#{1,6} |> |- \[[ x]\] |- |\d+\. )/

// marks around the selection: **bold**, _italic_, ~~struck~~, ==highlighted== (==💛 in a colour); with nothing
// selected, an empty pair with the cursor inside; already wrapped, unwrapped
export function wrap(view: EditorView, open: string, close = open) {
  const doc = view.state.doc
  const { to } = view.state.selection.main
  let { from } = view.state.selection.main
  // a line's own mark (a heading, a quote, a list item, a task) stays outside
  const line = doc.lineAt(from)
  const lead = from === line.from && from < to ? (line.text.match(LEAD)?.[0].length ?? 0) : 0
  from += Math.min(lead, to - from)
  const before = doc.sliceString(Math.max(0, from - open.length), from)
  const after = doc.sliceString(to, to + close.length)
  if (before === open && after === close) {
    view.dispatch({
      changes: [
        { from: from - open.length, to: from },
        { from: to, to: to + close.length }
      ],
      selection: { anchor: from - open.length, head: to - open.length }
    })
    return
  }
  view.dispatch({
    changes: [
      { from, insert: open },
      { from: to, insert: close }
    ],
    selection: { anchor: from + open.length, head: to + open.length }
  })
}

// the selected lines (from the cursor's line to the selection's last)
function lines(view: EditorView) {
  const { from, to } = view.state.selection.main
  const doc = view.state.doc
  const first = doc.lineAt(from).number
  const last = doc.lineAt(to).number
  return Array.from({ length: last - first + 1 }, (_, i) => doc.line(first + i))
}

// a mark at the start of each selected line; tapped again, taken off. numbered lists count up: 1. 2. 3.
export function mark(view: EditorView, lead: '> ' | '- ' | '- [ ] ' | '1. ') {
  const all = lines(view)
  const has = (text: string) => (lead === '1. ' ? /^\d+\. /.test(text) : text.startsWith(lead))
  const off = all.every((line) => has(line.text))
  view.dispatch({
    changes: all.map((line, i) => {
      const current = line.text.match(LEAD)?.[0] ?? ''
      const insert = off ? '' : lead === '1. ' ? `${i + 1}. ` : lead
      return { from: line.from, to: line.from + current.length, insert }
    })
  })
}

// a heading, a level deeper each tap: # → ## → … → ###### → none
export function heading(view: EditorView) {
  const all = lines(view)
  const level = all[0].text.match(/^(#{1,6}) /)?.[1].length ?? 0
  const next = level >= 6 ? '' : '#'.repeat(level + 1) + ' '
  view.dispatch({
    changes: all.map((line) => {
      const current = line.text.match(LEAD)?.[0] ?? ''
      return { from: line.from, to: line.from + current.length, insert: next }
    })
  })
}

// a link: the selection becomes its text, the cursor goes where its address is typed; with nothing selected,
// the cursor goes in its text
export function link(view: EditorView) {
  const { from, to } = view.state.selection.main
  const text = view.state.doc.sliceString(from, to)
  const insert = `[${text}]()`
  const cursor = from + (text ? insert.length - 1 : 1)
  view.dispatch({ changes: { from, to, insert }, selection: { anchor: cursor } })
}

// a block of its own, on fresh lines: before it, after it, and what's selected inside it
function block(view: EditorView, open: string, close: string) {
  const { from, to } = view.state.selection.main
  const doc = view.state.doc
  const start = doc.lineAt(from).from
  const end = doc.lineAt(to).to
  const inside = doc.sliceString(start, end)
  const pre = start > 0 && doc.lineAt(start - 1).text !== '' ? '\n' : ''
  const insert = `${pre}${open}${inside}${close}`
  const cursor = start + pre.length + open.length + inside.length
  view.dispatch({ changes: { from: start, to: end, insert }, selection: { anchor: cursor } })
}

// a code block around the selected lines (or an empty one, the cursor inside)
export const code = (view: EditorView) => block(view, '```\n', '\n```')

// a line across, under the cursor's line (a blank line between: right under text, "---" makes it a heading)
export function rule(view: EditorView) {
  const line = view.state.doc.lineAt(view.state.selection.main.head)
  const insert = `${line.text ? '\n\n' : ''}---\n`
  view.dispatch({ changes: { from: line.to, insert }, selection: { anchor: line.to + insert.length } })
}
