import { describe, expect, it } from 'vitest'

import {
  buildCategoryMix,
  buildWeekNutrition,
  niceTicks,
  plannedMeals,
  varietyAdvice,
} from './chartData'
import { createEmptyPlanner } from './weeklyPlanner'
import type { Recipe } from '../types/recipe'

function recipe(id: number, category: Recipe['category'], kcal = 500): Recipe & { kcal: number } {
  return {
    id,
    userId: null,
    title: `Recette ${id}`,
    category,
    difficulty: 'Facile',
    prepTime: 10,
    cookTime: 10,
    servings: 2,
    description: '',
    image: '🍲',
    imageUrl: null,
    tags: [],
    ingredients: [],
    steps: [],
    relatedRecipeIds: [],
    status: 'published',
    kcal,
  }
}

const pasta = recipe(1, 'Plat', 600)
const salad = recipe(2, 'Entrée', 200)
const cake = recipe(3, 'Sucré', 0)
const byId = new Map<string, Recipe>([pasta, salad, cake].map((item) => [String(item.id), item]))
const nutritionOf = (item: Recipe) => {
  const kcal = (item as Recipe & { kcal: number }).kcal
  return kcal > 0 ? { kcal, prot: 10, carb: 10, fat: 10 } : null
}

describe('buildWeekNutrition', () => {
  it('additionne les calories par jour et ignore les recettes non estimées', () => {
    const planner = createEmptyPlanner()
    planner.monday.lunch = '1'
    planner.monday.dinner = '2'
    planner.monday.dessert = '3'
    planner.wednesday.dinner = '1'

    const week = buildWeekNutrition(planner, byId, nutritionOf)
    expect(week.days[0]).toMatchObject({ label: 'Lun', kcal: 800, meals: 3 })
    expect(week.days[2].kcal).toBe(600)
    expect(week.days[1]).toMatchObject({ kcal: 0, meals: 0 })
    expect(week.average).toBe(700)
    expect(week.peakIndex).toBe(0)
  })

  it('renvoie une semaine vide sans repas', () => {
    const week = buildWeekNutrition(createEmptyPlanner(), byId, nutritionOf)
    expect(week.days).toHaveLength(7)
    expect(week.average).toBe(0)
    expect(week.peakIndex).toBe(-1)
  })
})

describe('buildCategoryMix', () => {
  it('compte les repas planifiés par catégorie, du plus fréquent au moins fréquent', () => {
    const planner = createEmptyPlanner()
    planner.monday.lunch = '2'
    planner.monday.dinner = '1'
    planner.tuesday.dinner = '1'
    planner.friday.snack = 'inconnue'

    const mix = buildCategoryMix(plannedMeals(planner, byId))
    expect(mix.map((item) => [item.category, item.count])).toEqual([
      ['Plat', 2],
      ['Entrée', 1],
    ])
    expect(mix[0].share).toBeCloseTo(2 / 3)
  })

  it('départage les égalités par l’ordre fixe des catégories', () => {
    const mix = buildCategoryMix([
      { recipe: cake, weight: 1 },
      { recipe: pasta, weight: 1 },
    ])
    expect(mix.map((item) => item.category)).toEqual(['Plat', 'Sucré'])
  })
})

describe('niceTicks', () => {
  it('donne des pas ronds', () => {
    expect(niceTicks(1850)).toEqual([0, 1000, 2000])
    expect(niceTicks(7)).toEqual([0, 2.5, 5, 7.5])
    expect(niceTicks(0)).toEqual([0])
  })
})

describe('varietyAdvice', () => {
  const mix = (counts: [Recipe['category'], number][]) => {
    const total = counts.reduce((sum, [, count]) => sum + count, 0)
    return counts.map(([category, count]) => ({ category, count, share: count / total }))
  }

  it('signale une catégorie qui écrase les autres', () => {
    expect(varietyAdvice(mix([['Plat', 5], ['Entrée', 1]]))).toBe('5 repas sur 6 sont dans « Plat » : pensez à varier.')
  })

  it('signale l’absence de repas végétarien sur une semaine remplie', () => {
    expect(varietyAdvice(mix([['Plat', 2], ['Entrée', 2], ['Sucré', 1]]))).toMatch(/Aucun repas végétarien/)
  })

  it('félicite une semaine variée', () => {
    expect(varietyAdvice(mix([['Plat', 2], ['Végétarien', 2], ['Entrée', 1]]))).toBe(
      'Semaine variée : 3 catégories au menu sur 5 repas.',
    )
    expect(varietyAdvice([])).toBe('')
  })
})
