import { describe, expect, it } from 'vitest'
import { learnHabits, suggestHabits, type ShoppingHabit } from './shoppingHabits'

const texts = (habits: ShoppingHabit[]) => habits.map((habit) => habit.text)

describe('articles habituels', () => {
  it('compte une fois par jour et garde la dernière quantité', () => {
    let habits = learnHabits([], ['6 œufs', 'Lait'], '2026-12-01')
    habits = learnHabits(habits, ['œufs'], '2026-12-01')
    habits = learnHabits(habits, ['12 oeufs'], '2026-12-08')
    expect(habits.find((habit) => habit.text === '12 oeufs')).toEqual({ text: '12 oeufs', days: 2, last: '2026-12-08' })
    expect(habits).toHaveLength(2)
  })

  it('propose les plus fréquents, sans ce qui est déjà à acheter', () => {
    let habits = learnHabits([], ['pain', 'lait', 'bougies'], '2026-12-01')
    habits = learnHabits(habits, ['lait', '500 g de café'], '2026-12-08')
    expect(texts(suggestHabits(habits, []))[0]).toBe('lait')
    expect(texts(suggestHabits(habits, [{ text: '2 l de lait' }, { text: 'Bougie' }]))).toEqual(['500 g de café', 'pain'])
  })

  it('un nouvel article entre même quand la liste est pleine', () => {
    let habits: ShoppingHabit[] = Array.from({ length: 60 }, (_, index) => ({ text: `article${index}x`, days: 5, last: '2026-12-01' }))
    habits = learnHabits(habits, ['levure'], '2026-12-02')
    expect(habits).toHaveLength(60)
    expect(texts(habits)).toContain('levure')
  })
})
