import { on } from 'svelte/events'

// a textarea that grows with its lines (its css max-height stops it: then it scrolls)
export function growing(field: HTMLTextAreaElement) {
  const fit = () => {
    field.style.height = 'auto'
    field.style.height = `${field.scrollHeight}px`
    // once it scrolls, the line being typed stays clear of the fades at its ends
    requestAnimationFrame(() => showCaret(field))
  }
  fit()
  return on(field, 'input', fit)
}

// while typing a long title, scrolls it just enough that the cursor's line shows clear of the fades at its ends
// (a hidden copy of the text, cut at the cursor, tells how far down it is)
function showCaret(field: HTMLTextAreaElement) {
  const style = getComputedStyle(field)
  const copy = document.createElement('div')
  for (const property of [
    'fontFamily',
    'fontSize',
    'fontWeight',
    'fontVariationSettings',
    'lineHeight',
    'letterSpacing',
    'paddingTop',
    'paddingLeft',
    'paddingRight'
  ] as const)
    copy.style[property] = style[property]
  Object.assign(copy.style, {
    position: 'absolute',
    boxSizing: 'border-box',
    visibility: 'hidden',
    width: `${field.clientWidth}px`,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word'
  })
  copy.textContent = field.value.slice(0, field.selectionStart)
  const marker = document.createElement('span')
  marker.textContent = '\u200b'
  copy.append(marker)
  document.body.append(copy)
  const top = marker.offsetTop
  const line = marker.offsetHeight
  copy.remove()
  const above = field.scrollTop + parseFloat(style.paddingTop)
  const below = field.scrollTop + field.clientHeight - parseFloat(style.paddingBottom)
  if (top >= above && top + line <= below) return
  field.scrollTop += top < above ? top - above : top + line - below
}
