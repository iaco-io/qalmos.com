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
  black: '#1c1c1c',
  gray: '#8e8e8e',
  white: '#f2f2f2',
  brown: '#a2714c'
}

export const paint = (color: Color | null) => (color ? PAINT[color] : undefined)

// a notebook's tab: the first two characters of its name, trimmed ("🍎 groceries" → "🍎")
export const mark = (name: string) =>
  [...new Intl.Segmenter().segment(name.trim())]
    .slice(0, 2)
    .map((part) => part.segment)
    .join('')
    .trim()
