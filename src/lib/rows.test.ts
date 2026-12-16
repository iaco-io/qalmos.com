import { expect, test } from 'vitest'
import { inRows } from './rows.ts'

const sizes = (count: number) => inRows(Array.from({ length: count })).map((row) => row.length)

test('rows of three at most, as even as can be, the fuller first', () => {
  expect(sizes(0)).toEqual([])
  expect(sizes(1)).toEqual([1])
  expect(sizes(3)).toEqual([3])
  expect(sizes(4)).toEqual([2, 2])
  expect(sizes(5)).toEqual([3, 2])
  expect(sizes(7)).toEqual([3, 2, 2])
  expect(sizes(8)).toEqual([3, 3, 2])
})

test('every item, in order', () => {
  expect(inRows([1, 2, 3, 4, 5]).flat()).toEqual([1, 2, 3, 4, 5])
})
