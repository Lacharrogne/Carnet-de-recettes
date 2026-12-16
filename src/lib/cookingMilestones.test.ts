import { describe, expect, it } from 'vitest'
import type { CookingHistory } from './cookingHistory'
import {
  countCooked,
  countDistinctCooked,
  pickCookingCelebration,
} from './cookingMilestones'

const at = '2026-12-16T12:00:00.000Z'

function history(counts: number[]): CookingHistory {
  return Object.fromEntries(
    counts.map((count, index) => [String(index + 1), { count, lastCookedAt: at }]),
  )
}

describe('countCooked / countDistinctCooked', () => {
  it('compte les plats et les recettes différentes', () => {
    const value = history([3, 1, 2])
    expect(countCooked(value)).toBe(6)
    expect(countDistinctCooked(value)).toBe(3)
  })

  it('renvoie 0 pour un historique vide', () => {
    expect(countCooked({})).toBe(0)
    expect(countDistinctCooked({})).toBe(0)
  })
})

describe('pickCookingCelebration', () => {
  it('fête le tout premier plat', () => {
    expect(pickCookingCelebration({}, history([1]))?.title).toBe(
      'Premier plat cuisiné !',
    )
  })

  it('fête le 5e plat', () => {
    expect(pickCookingCelebration(history([4]), history([5]))?.title).toBe(
      '5 plats cuisinés !',
    )
  })

  it('préfère le palier de recettes différentes', () => {
    const before = history(Array.from({ length: 9 }, () => 1))
    const after = history(Array.from({ length: 10 }, () => 1))
    expect(pickCookingCelebration(before, after)?.title).toBe(
      '10 recettes différentes !',
    )
  })

  it('ne fête rien entre deux paliers', () => {
    expect(pickCookingCelebration(history([5]), history([6]))).toBeNull()
  })
})
