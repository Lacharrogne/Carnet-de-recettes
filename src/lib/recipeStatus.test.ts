import { describe, expect, it } from 'vitest'
import type { RecipeStatus } from '../types/recipe'
import { isListedFor, readStatus, statusColumns } from './recipeStatus'

describe('readStatus et statusColumns', () => {
  it.each<RecipeStatus>(['draft', 'friends', 'published'])('« %s » revient tel quel', (status) => {
    expect(readStatus(statusColumns(status))).toBe(status)
  })

  it('une recette pour les amis reste privée pour la règle publique de la base', () => {
    expect(statusColumns('friends')).toEqual({ status: 'draft', shared_with_friends: true })
    expect(statusColumns('published').shared_with_friends).toBe(false)
  })
})

describe('isListedFor', () => {
  const recipe = (status: RecipeStatus, userId = 'lea') => ({ status, userId })

  it('montre les recettes des amis, pas celles des autres', () => {
    expect(isListedFor(recipe('friends'), 'moi', ['lea'])).toBe(true)
    expect(isListedFor(recipe('friends'), 'moi', ['paul'])).toBe(false)
  })

  it('garde une recette privée pour son auteur', () => {
    expect(isListedFor(recipe('draft'), 'moi', ['lea'])).toBe(false)
    expect(isListedFor(recipe('draft', 'moi'), 'moi', [])).toBe(true)
    expect(isListedFor(recipe('published'), 'moi', [])).toBe(true)
  })
})
