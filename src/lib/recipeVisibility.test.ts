import { describe, expect, it } from 'vitest'

import type { Recipe, RecipeStatus } from '../types/recipe'
import { recipeMatchesVisibility, type RecipeVisibilityMode } from './recipeVisibility'

const recipe = (id: string, userId: string | null, status: RecipeStatus) => ({ id, userId, status }) as unknown as Recipe

const RECIPES = [
  recipe('mienne privée', 'moi', 'draft'),
  recipe('mienne amis', 'moi', 'friends'),
  recipe('mienne partagée', 'moi', 'published'),
  recipe('ami réservée', 'lea', 'friends'),
  recipe('ami partagée', 'lea', 'published'),
  recipe('autre partagée', 'paul', 'published'),
  recipe('sans auteur', null, 'published'),
]

const shown = (mode: RecipeVisibilityMode, friendId: string | null = null, myId: string | null = 'moi') =>
  RECIPES.filter((item) => recipeMatchesVisibility(item, { mode, friendId }, myId, new Set(['lea']))).map(({ id }) => id)

const SHARED = ['mienne partagée', 'ami partagée', 'autre partagée', 'sans auteur']
const MINE = ['mienne privée', 'mienne amis', 'mienne partagée']

describe('recettes de chaque onglet', () => {
  it('« Communauté » ne contient que des recettes partagées avec tous', () => {
    expect(shown('community')).toEqual(SHARED)
    expect(shown('community', null, null)).toEqual(SHARED)
  })

  it('« Mes recettes » contient toutes les miennes, et rien d’autre', () => {
    expect(shown('mine')).toEqual(MINE)
    // Sans compte, une recette sans auteur n'est pas « à moi ».
    expect(shown('mine', null, null)).toEqual([])
  })

  it('« Amis » ajoute ce que mes amis partagent ou me réservent', () => {
    expect(shown('friends')).toEqual([...MINE, 'ami réservée', 'ami partagée'])
    expect(shown('friend', 'lea')).toEqual([...MINE, 'ami réservée', 'ami partagée'])
    expect(shown('friend', 'paul')).toEqual([...MINE, 'autre partagée'])
  })
})
