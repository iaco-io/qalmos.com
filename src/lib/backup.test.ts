import { describe, expect, it } from 'vitest'
import { isSealed, open, seal } from './backup.ts'

const data = { app: 'qalmos', data: { agenda: [{ title: 'água, 🌱 and more' }] } }

describe('backup', () => {
  it('without a password: plain json', async () => {
    const text = await seal(data)
    expect(isSealed(text)).toBe(false)
    expect(await open(text)).toEqual(data)
  })

  it('with a password: sealed, opened only with it', async () => {
    const text = await seal(data, 'calm')
    expect(isSealed(text)).toBe(true)
    expect(text).not.toContain('água')
    expect(await open(text, 'calm')).toEqual(data)
    expect(await open(text, 'wrong')).toBeNull()
  })

  it('not json: nothing', async () => {
    expect(isSealed('nope')).toBe(false)
    expect(await open('nope')).toBeNull()
  })
})
