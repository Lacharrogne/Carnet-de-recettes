import { describe, expect, it } from 'vitest'
import type { Recipe } from '../types/recipe'
import { averageRatings, pickFeatured, ratingsFromOthers, type RatingRow } from './recipeRatings'

const recipe = (id: number, extra: Partial<Recipe> = {}) =>
  ({ id, userId: 'autrice', status: 'published', imageUrl: null, ...extra }) as Recipe
const notes = (recipe_id: number, ratings: Record<string, number>): RatingRow[] =>
  Object.entries(ratings).map(([user_id, rating]) => ({ recipe_id, user_id, rating }))
const ids = (recipes: Recipe[]) => recipes.map(({ id }) => id)

describe('averageRatings', () => {
  it('fait la moyenne au dixième, recette par recette', () => {
    const result = averageRatings([...notes(1, { a: 5, b: 4, c: 4 }), ...notes(2, { a: 2 })])
    expect(result.get(1)).toEqual({ average: 4.3, count: 3 })
    expect(result.get(2)).toEqual({ average: 2, count: 1 })
    expect(result.has(3)).toBe(false)
  })
})

describe('ratingsFromOthers', () => {
  it('ne compte ni la note ni l’avis de l’auteur', () => {
    const result = ratingsFromOthers(notes(1, { autrice: 5, a: 3, b: 4 }), [recipe(1)])
    expect(result.get(1)).toEqual({ average: 3.5, count: 2 })
  })

  it('une recette notée par son seul auteur n’a pas de note', () => {
    expect(ratingsFromOthers(notes(1, { autrice: 5 }), [recipe(1)]).size).toBe(0)
  })

  it('l’auteur d’une recette compte comme les autres sur celle d’une autre personne', () => {
    const recipes = [recipe(1), recipe(2, { userId: 'paul' })]
    expect(ratingsFromOthers(notes(2, { autrice: 4 }), recipes).get(2)).toEqual({ average: 4, count: 1 })
  })
})

describe('pickFeatured', () => {
  const recipes = [1, 2, 3, 4].map((id) => recipe(id))
  const pick = (rows: RatingRow[], list = recipes) => pickFeatured(list, ratingsFromOthers(rows, list))

  it('range les mieux notées dès que trois recettes ont trois avis d’autres personnes', () => {
    const result = pick([
      ...notes(1, { a: 4, b: 4, c: 4 }),
      ...notes(2, { a: 5, b: 5, c: 5 }),
      ...notes(3, { a: 4, b: 4, c: 4, d: 4 }),
      ...notes(4, { a: 5, b: 5 }),
    ])
    expect(result.kind).toBe('topRated')
    expect(ids(result.recipes)).toEqual([2, 3, 1])
  })

  it('la note de l’auteur ne fait pas franchir les trois avis', () => {
    const almost = { a: 5, b: 5, autrice: 5 }
    expect(pick([...notes(1, almost), ...notes(2, almost), ...notes(3, almost)]).kind).toBe('latest')
  })

  it('sinon, montre les dernières publiées, celles avec photo d’abord', () => {
    const list = [recipe(1, { imageUrl: 'x' }), recipe(2), recipe(3, { imageUrl: 'x' }), recipe(4)]
    const result = pick([], list)
    expect(result.kind).toBe('latest')
    expect(ids(result.recipes)).toEqual([3, 1, 4])
  })

  it('ne met jamais en avant une recette privée', () => {
    expect(ids(pick([], [recipe(1), recipe(2, { status: 'draft', imageUrl: 'x' })]).recipes)).toEqual([1])
    expect(pick([], []).recipes).toEqual([])
  })
})
