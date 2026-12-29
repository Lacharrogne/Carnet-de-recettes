import { describe, expect, it } from 'vitest'
import { deletionMessage, forgetRecipe } from './recipeDeletion'
import { createEmptyPlanner, getAllPlannedRecipeIds, placeRecipe } from './weeklyPlanner'

const recipe = { id: 7, title: 'Gâteau' }
const once = placeRecipe(createEmptyPlanner(), 'wednesday', 'dinner', '7', 2)
const start = 'Voulez-vous vraiment supprimer la recette «\u00a0Gâteau\u00a0»\u00a0? Cette action est définitive.'

describe('supprimer une recette', () => {
  it('annonce les repas et les ingrédients retirés', () => {
    expect(deletionMessage(recipe, createEmptyPlanner(), [])).toBe(start)
    expect(deletionMessage(recipe, once, [{ checked: false }])).toBe(
      `${start} Elle est prévue mercredi au dîner. Ce repas et ses ingrédients seront retirés.`,
    )
    expect(deletionMessage(recipe, placeRecipe(once, 'thursday', 'lunch', '7'), [{ checked: true }])).toBe(
      `${start} Elle est prévue mercredi au dîner et jeudi au déjeuner. Ces repas et leurs ingrédients seront retirés. Les articles déjà cochés restent dans la liste.`,
    )
    expect(deletionMessage(recipe, createEmptyPlanner(), [{ checked: false }])).toBe(
      `${start} Ses ingrédients seront retirés de la liste de courses.`,
    )
  })

  it('ne retire que cette recette du planning', () => {
    const planner = placeRecipe(once, 'friday', 'lunch', '8')
    expect(getAllPlannedRecipeIds(forgetRecipe(planner, 7))).toEqual(['8'])
    expect(forgetRecipe(planner, 7).wednesday.people).toBeUndefined()
  })
})
