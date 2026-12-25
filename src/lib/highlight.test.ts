import { describe, expect, test } from 'vitest'
import { parser } from '@lezer/markdown'
import { BLACK, colorAt, Highlight, Spoiler, Underline } from './highlight.ts'

const markdown = parser.configure([Highlight, Underline, Spoiler])
// the names of the nodes a text parses into
function nodes(text: string) {
  const names: string[] = []
  markdown.parse(text).iterate({ enter: (node) => void names.push(node.name) })
  return names
}

describe('highlights', () => {
  test('==text== is highlighted', () => {
    expect(nodes('a ==b== c')).toContain('Highlight')
  })

  test('not inside words, or with spaces at its ends, or with three "="', () => {
    expect(nodes('a== b ==c')).not.toContain('Highlight')
    expect(nodes('a === b === c')).not.toContain('Highlight')
  })

  test('an emoji right after "==" picks its colour', () => {
    expect(colorAt('💚text')).toEqual({ color: '#30a46c', length: 2 })
    expect(colorAt('⚫️text')).toEqual({ color: BLACK, length: 2 }) // with its emoji-look mark
    expect(colorAt('text')).toBeNull()
  })
})

describe('underline', () => {
  test('reads ++text++, not a lone + or a longer run', () => {
    expect(nodes('a ++b++ c')).toContain('Underline')
    expect(nodes('1 + 2 ++ 3')).not.toContain('Underline')
    expect(nodes('a +++ b +++ c')).not.toContain('Underline')
  })
})

describe('spoiler', () => {
  test('reads ||text||, not a lone |', () => {
    expect(nodes('a ||b|| c')).toContain('Spoiler')
    expect(nodes('a | b | c')).not.toContain('Spoiler')
  })
})
