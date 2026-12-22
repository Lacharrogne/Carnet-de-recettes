import { describe, expect, it } from 'vitest'
import { wholeNumber } from './wholeNumber'

describe('wholeNumber', () => {
  it('arrondit et respecte le minimum', () => {
    expect(wholeNumber('12,5', 0)).toBe(13)
    expect(wholeNumber('12.4', 0)).toBe(12)
    expect(wholeNumber('', 1)).toBe(1)
    expect(wholeNumber('-3', 0)).toBe(0)
    expect(wholeNumber(Number.NaN, 1)).toBe(1)
  })
})
