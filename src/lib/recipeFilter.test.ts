import { describe, expect, it } from 'vitest'

import type { Recipe } from '../types/recipe'
import { filterAndSortRecipes, matchesRecipeSearch } from './recipeFilter'

const recipe = (values: Partial<Recipe>) =>
  ({
    id: 1,
    title: 'Tarte',
    description: '',
    category: 'Sucré',
    tags: [],
    ingredients: [],
    prepTime: 10,
    cookTime: 10,
    difficulty: 'Facile',
    ...values,
  }) as Recipe

const tarte = recipe({ id: 1, title: 'Tarte aux pommes', ingredients: ['3 Pommes'], cookTime: 40, difficulty: 'Moyen' })
const curry = recipe({ id: 2, title: 'Curry', category: 'Plat', tags: ['Rapide'], difficulty: 'Difficile' })
const soupe = recipe({ id: 3, title: 'Soupe', description: 'Aux pommes de terre', prepTime: 5 })
const all = [tarte, curry, soupe]
const none = { search: '', category: '', sort: 'recent' } as const
const ids = (list: Recipe[]) => list.map(({ id }) => id)

describe('recherche dans les recettes', () => {
  it('cherche dans le titre, la description, les étiquettes et les ingrédients', () => {
    expect(all.filter((r) => matchesRecipeSearch(r, ' POMMES '))).toEqual([tarte, soupe])
    expect(all.filter((r) => matchesRecipeSearch(r, 'rapide'))).toEqual([curry])
  })

  it('garde tout sans recherche, et ne change pas la liste reçue', () => {
    expect(ids(filterAndSortRecipes(all, none))).toEqual([3, 2, 1])
    expect(ids(all)).toEqual([1, 2, 3])
  })

  it('filtre par catégorie et trie', () => {
    expect(ids(filterAndSortRecipes(all, { ...none, category: 'Plat' }))).toEqual([2])
    expect(ids(filterAndSortRecipes(all, { ...none, sort: 'name' }))).toEqual([2, 3, 1])
    expect(ids(filterAndSortRecipes(all, { ...none, sort: 'time' }))).toEqual([3, 2, 1])
    expect(ids(filterAndSortRecipes(all, { ...none, sort: 'difficulty' }))).toEqual([3, 1, 2])
  })
})
