import { describe, expect, it } from 'vitest'
import type { Recipe } from '../types/recipe'
import { sortByProtein, type ProteinScore } from './proteinSort'

const recipe = (id: number, title: string) => ({ id, title }) as Recipe

describe('sortByProtein', () => {
  it('met les plus protéinées devant, les estimations douteuses à la fin', () => {
    const scores: Record<number, ProteinScore> = {
      1: { prot: 12, reliable: true },
      2: { prot: 45, reliable: false },
      3: { prot: 38, reliable: true },
      4: { prot: 38, reliable: true },
    }
    const sorted = sortByProtein(
      [recipe(1, 'Soupe'), recipe(2, 'Mystère'), recipe(3, 'Poulet'), recipe(4, 'Lentilles')],
      (r) => scores[r.id],
    )
    expect(sorted.map((r) => r.title)).toEqual(['Lentilles', 'Poulet', 'Soupe', 'Mystère'])
  })

  it('calcule vraiment les protéines à partir des ingrédients', () => {
    const poulet = {
      id: 1,
      title: 'Poulet riz',
      servings: 2,
      ingredients: ['400 g blanc de poulet', '150 g riz'],
    } as Recipe
    const salade = {
      id: 2,
      title: 'Salade verte',
      servings: 2,
      ingredients: ['200 g salade', '1 c. à soupe huile d’olive'],
    } as Recipe
    expect(sortByProtein([salade, poulet])[0].title).toBe('Poulet riz')
  })
})
