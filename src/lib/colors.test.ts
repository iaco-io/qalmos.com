import { describe, expect, it } from 'vitest'
import { mark } from './colors.ts'

describe('mark', () => {
  it('keeps the first two characters, trimmed', () => {
    expect(mark('🍎 groceries')).toBe('🍎')
    expect(mark('norsk')).toBe('no')
    expect(mark('  Q ')).toBe('Q')
    expect(mark('👨‍👩‍👧 family')).toBe('👨‍👩‍👧')
  })
})
