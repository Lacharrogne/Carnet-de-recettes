import { describe, expect, it, vi } from 'vitest'
import type { Recipe } from '../types/recipe'
import { formatEuro, getRecipeNutrition } from './recipeNutrition'
import { reconcileRecipeLines } from './recipeShopping'
import { mealPeople, peopleLabel, peopleOf, plannedServings } from './tableSize'
import { createEmptyPlanner, forgetPeople, placeRecipe } from './weeklyPlanner'

// Calcul pur : pas besoin du client Supabase, qui exige ses réglages.
vi.mock('./supabase', () => ({ supabase: {}, readStoredUser: () => null }))

/** Le même nombre de personnes partout : coût, planning, liste de courses. */

const recipe = {
  id: 17,
  title: 'Patates douces',
  category: 'Plat',
  servings: 2,
  ingredients: ['300 g riz', '125 g champignons', '1 oignon'],
} as unknown as Recipe

const PEOPLE = [1, 2, 3, 4]
const plan = (people?: number) => placeRecipe(createEmptyPlanner(), 'monday', 'dinner', '17', people)

describe('coût d’une recette', () => {
  const { costPerServing, totalCost, perServing } = getRecipeNutrition(recipe)
  const totalFor = (people: number) => costPerServing * people

  it.each(PEOPLE)('pour %i : le coût par personne multiplié par le nombre', (people) => {
    expect(totalFor(people)).toBeCloseTo((totalCost / 2) * people, 10)
    // La même recette écrite pour ce nombre, à quantités égales : par personne, rien ne bouge.
    const scaled = { ...recipe, servings: 2 * people, ingredients: Array(people).fill(recipe.ingredients).flat() }
    expect(getRecipeNutrition(scaled).costPerServing).toBeCloseTo(costPerServing, 10)
    expect(getRecipeNutrition(scaled).perServing).toEqual(perServing)
  })

  it('à 4, le double de 2', () => {
    expect(totalFor(2)).toBeGreaterThan(0)
    expect(totalFor(4)).toBe(totalFor(2) * 2)
  })

  it('n’arrondit qu’à l’affichage', () => {
    const small = { ...recipe, servings: 7, ingredients: ['100 g riz'] }
    const cost = getRecipeNutrition(small)
    expect(cost.costPerServing * 7).toBeCloseTo(cost.totalCost, 10)
    expect(cost.costPerServing).not.toBe(Number(cost.costPerServing.toFixed(2)))
    expect(formatEuro(1.566)).toBe('1,57 €')
    expect(formatEuro(1.566 * 2)).toBe('3,13 €')
  })
})

describe('nombre de personnes prévu', () => {
  it.each(PEOPLE)('%i choisies : même nombre au planning et dans la liste', (people) => {
    const planner = plan(people)
    expect(mealPeople(planner, 'monday', 'dinner', recipe, null)).toBe(people)
    expect(peopleLabel(peopleOf(planner, recipe, null))).toBe(`${people} pers.`)
    const wanted = plannedServings(planner, recipe, null)
    expect(wanted).toBe(people)
    expect(reconcileRecipeLines(recipe, wanted, []).add).toContain(`${150 * people} g riz`)
  })

  it.each(PEOPLE)('« À table » à %i remplace le nombre choisi', (table) => {
    const planner = forgetPeople(plan(6))
    expect(peopleOf(planner, recipe, table)).toEqual([table])
    expect(plannedServings(planner, recipe, table)).toBe(table)
  })

  it('sans choix ni réglage : celui de la recette', () => {
    expect(peopleOf(plan(), recipe, null)).toEqual([2])
  })

  it('prévue deux fois : chaque repas garde le sien', () => {
    const planner = placeRecipe(plan(4), 'friday', 'lunch', '17')
    expect(peopleLabel(peopleOf(planner, recipe, null))).toBe('2 et 4 pers.')
    expect(plannedServings(planner, recipe, null)).toBe(6)
    // Le repas à 4 retiré, il reste celui à 2.
    expect(peopleOf(placeRecipe(planner, 'monday', 'dinner', ''), recipe, null)).toEqual([2])
  })
})
