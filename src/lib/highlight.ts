import { Tag, tags } from '@lezer/highlight'
import type { MarkdownConfig } from '@lezer/markdown'

// ==highlighted== text, a markdown extra (as Obsidian and others read it), parsed like GitHub's ~~strikethrough~~;
// an emoji right after the opening "==" picks its colour: ==🩷pink==

const highlighted = Tag.define()

const RED = '#e5484d'
const ORANGE = '#f76b15'
const YELLOW = '#f5c400'
const GREEN = '#30a46c'
const BLUE = '#0090ff'
const PURPLE = '#8e4ec6'
export const BLACK = '#000000'
export const WHITE = '#ffffff'
const BROWN = '#a0705a'

// each colour's emoji: hearts, circles and squares
export const COLORS: Record<string, string> = {
  '🩷': '#f76cad',
  '❤': RED,
  '🧡': ORANGE,
  '💛': YELLOW,
  '💚': GREEN,
  '🩵': '#45b8e6',
  '💙': BLUE,
  '💜': PURPLE,
  '🖤': BLACK,
  '🩶': '#8b8d98',
  '🤍': WHITE,
  '🤎': BROWN,
  '🔴': RED,
  '🟠': ORANGE,
  '🟡': YELLOW,
  '🟢': GREEN,
  '🔵': BLUE,
  '🟣': PURPLE,
  '⚫': BLACK,
  '⚪': WHITE,
  '🟤': BROWN,
  '🟥': RED,
  '🟧': ORANGE,
  '🟨': YELLOW,
  '🟩': GREEN,
  '🟦': BLUE,
  '🟪': PURPLE,
  '⬛': BLACK,
  '⬜': WHITE,
  '🟫': BROWN
}

// the colour emoji a highlight starts with (and its length, with the "use the emoji look" mark after it)
export function colorAt(text: string) {
  for (const [emoji, color] of Object.entries(COLORS))
    if (text.startsWith(emoji)) return { color, length: emoji.length + (text[emoji.length] === '\uFE0F' ? 1 : 0) }
  return null
}

const space = /\s|^$/
const punctuation = /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~\p{P}\p{S}]/u

// a pair of two-character marks around text, as "==" or "++" (parsed like ~~strikethrough~~)
function pair(name: string, char: string, tag: Tag): MarkdownConfig {
  const code = char.charCodeAt(0)
  const delimiter = { resolve: name, mark: `${name}Mark` }
  return {
    defineNodes: [
      { name, style: { [`${name}/...`]: tag } },
      { name: `${name}Mark`, style: tags.processingInstruction }
    ],
    parseInline: [
      {
        name,
        parse(cx, next, pos) {
          // two of it, not part of a longer run
          if (next !== code || cx.char(pos + 1) !== code || cx.char(pos + 2) === code) return -1
          const before = cx.slice(pos - 1, pos)
          const after = cx.slice(pos + 2, pos + 3)
          const [sBefore, sAfter] = [space.test(before), space.test(after)]
          const [pBefore, pAfter] = [punctuation.test(before), punctuation.test(after)]
          return cx.addDelimiter(
            delimiter,
            pos,
            pos + 2,
            !sAfter && (!pAfter || sBefore || pBefore),
            !sBefore && (!pBefore || sAfter || pAfter)
          )
        },
        after: 'Emphasis'
      }
    ]
  }
}

export const Highlight = pair('Highlight', '=', highlighted)

// a ||spoiler||, hidden till tapped (as Discord writes it)
export const spoiler = Tag.define()
export const Spoiler = pair('Spoiler', '|', spoiler)

// ++underlined++ text (as markdown-it's "ins" reads it)
export const underlined = Tag.define()
export const Underline = pair('Underline', '+', underlined)
