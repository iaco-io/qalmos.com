import type { Color } from './data.svelte.ts'

// how a folder's or notebook's color paints (the app's own ones follow light and dark mode)
const PAINT: Record<Color, string> = {
  pink: '#e879b0',
  red: 'var(--red)',
  orange: 'var(--orange)',
  yellow: 'var(--yellow)',
  green: 'var(--green)',
  cyan: '#5cc4d8',
  blue: 'var(--blue)',
  purple: 'var(--purple)',
  // (black, grey and white as greys that stay readable on both themes: black a little lighter in dark mode,
  // white a little darker in light mode)
  black: 'light-dark(#262626, #767676)',
  gray: 'light-dark(#8e8e8e, #a8a8a8)',
  white: 'light-dark(#adadad, #e8e8e8)',
  brown: '#a2714c'
}

export const paint = (color: Color | null) => (color ? PAINT[color] : undefined)

// a color as two: its light mode's (deeper) and its dark mode's (brighter), for a line and its fill that
// stand apart: in light mode a deeper line round a brighter fill, in dark mode the other way round
const PAIRS: Record<Color, [deeper: string, brighter: string]> = {
  pink: ['#c9558f', '#f0a0c8'],
  red: ['#c0392b', '#e57366'],
  orange: ['#d9822b', '#f0a35c'],
  yellow: ['#c9a227', '#f5cf4a'],
  green: ['#4b9a6a', '#7cc596'],
  cyan: ['#2f9db3', '#8adbe9'],
  blue: ['#3a7bbf', '#7fb2e5'],
  purple: ['#7b5bd6', '#a88cf7'],
  black: ['#1c1c1c', '#5a5a5a'],
  gray: ['#6e6e6e', '#b4b4b4'],
  white: ['#bdbdbd', '#f2f2f2'],
  brown: ['#7d5235', '#c79a76']
}
export const pair = (color: Color | null) => {
  if (!color) return null
  const [deeper, brighter] = PAIRS[color]
  return { line: `light-dark(${deeper}, ${brighter})`, fill: `light-dark(${brighter}, ${deeper})` }
}

// a notebook's tab: the first two characters of its name, trimmed ("🍎 groceries" → "🍎")
export const mark = (name: string) =>
  [...new Intl.Segmenter().segment(name.trim())]
    .slice(0, 2)
    .map((part) => part.segment)
    .join('')
    .trim()
