import { describe, expect, it } from 'vitest'

import type { Recipe } from '../types/recipe'
import { countEmptyMains, generateWeeklyPlan, placedRecipeIds } from './weeklyPlanGenerator'
import {
  DAYS,
  createEmptyPlanner,
  dayKeyOf,
  daysFrom,
  describeDays,
  getAllPlannedRecipeIds,
  placeRecipe,
  type DayKey,
} from './weeklyPlanner'

const recipe = (id: number, category = 'Plat', ingredients = ['200 g de riz']) =>
  ({ id, title: `Recette ${id}`, category, ingredients, tags: [], servings: 2 }) as unknown as Recipe
const many = Array.from({ length: 20 }, (_, index) => recipe(index + 1))
const week = DAYS.map((day) => day.key)

// Du lundi 4 au dimanche 10 janvier 2027.
const CASES: { name: string; date: Date; today: DayKey; ahead: number; text: string }[] = [
  { name: 'lundi', date: new Date(2027, 0, 4, 0, 5), today: 'monday', ahead: 7, text: 'de lundi à dimanche' },
  { name: 'jeudi', date: new Date(2027, 0, 7, 12), today: 'thursday', ahead: 4, text: 'de jeudi à dimanche' },
  { name: 'dimanche', date: new Date(2027, 0, 10, 23, 55), today: 'sunday', ahead: 1, text: 'dimanche' },
]

describe.each(CASES)('un $name', ({ date, today, ahead, text }) => {
  const days = daysFrom(dayKeyOf(date))
  const past = week.filter((day) => !days.includes(day))

  it('reconnaît le jour et ceux qui restent', () => {
    expect(dayKeyOf(date)).toBe(today)
    expect(days).toHaveLength(ahead)
    expect(days[0]).toBe(today)
    expect(days.at(-1)).toBe('sunday')
    expect(describeDays(days)).toBe(text)
  })

  it('remplit à partir d’aujourd’hui et ne touche pas aux jours passés', () => {
    let base = createEmptyPlanner()
    for (const day of past) base = placeRecipe(base, day, 'dinner', '1', 3)
    const planner = generateWeeklyPlan(many, { days, base, repeat: 'never' })
    for (const day of past) expect(planner[day]).toEqual(base[day])
    expect(countEmptyMains(planner, days)).toBe(0)
  })

  it('ne sert une recette qu’une fois, repas gardés compris, puis complète en répétant', () => {
    const pool = many.slice(0, 2)
    const base = past.length > 0 ? placeRecipe(createEmptyPlanner(), 'monday', 'lunch', '1') : createEmptyPlanner()
    const planner = generateWeeklyPlan(pool, { days, base, repeat: 'never' })
    expect(getAllPlannedRecipeIds(planner).sort()).toEqual(['1', '2'])

    const completed = generateWeeklyPlan(pool, { days, base: planner, keepMeals: true, repeat: 'asNeeded' })
    expect(countEmptyMains(completed, days)).toBe(0)
    for (const day of days) {
      expect(completed[day].lunch).not.toBe(completed[day].dinner)
      for (const meal of ['lunch', 'dinner'] as const) {
        if (planner[day][meal]) expect(completed[day][meal]).toBe(planner[day][meal])
      }
    }
    for (const day of past) expect(completed[day]).toEqual(planner[day])
  })
})

describe('éviter les répétitions', () => {
  it('vaut pour tous les repas, et laisse vide plutôt que de répéter', () => {
    const pool = [recipe(1), recipe(2, 'Petit-déjeuner'), recipe(3, 'Sucré')]
    expect(getAllPlannedRecipeIds(generateWeeklyPlan(pool, { repeat: 'never' })).sort()).toEqual(['1', '2', '3'])
  })

  it('reconnaît une copie, qui porte le nom de l’originale', () => {
    const pool = [recipe(1), { ...recipe(2), title: 'Recette 1 ' }]
    expect(getAllPlannedRecipeIds(generateWeeklyPlan(pool, { repeat: 'never' }))).toHaveLength(1)
  })

  it('complète sans jamais placer une recette à vérifier', () => {
    const pool = [recipe(1), recipe(2, 'Plat', ['4 saucisses de Toulouse'])]
    const planner = generateWeeklyPlan(pool, { diets: ['glutenFree'], repeat: 'asNeeded' })
    expect(new Set(getAllPlannedRecipeIds(planner))).toEqual(new Set(['1']))
    expect(countEmptyMains(planner, week)).toBe(7)
  })

  it('sans l’option, trois fois au plus', () => {
    expect(getAllPlannedRecipeIds(generateWeeklyPlan([recipe(1)]))).toHaveLength(3)
  })

  it('une case gardée n’est pas comptée comme ajoutée', () => {
    const base = placeRecipe(createEmptyPlanner(), 'sunday', 'lunch', '1')
    const after = placeRecipe(base, 'sunday', 'dinner', '2')
    expect(placedRecipeIds(base, after, ['sunday'], true)).toEqual(['2'])
    expect(placedRecipeIds(base, after, ['sunday'])).toEqual(['1', '2'])
  })
})
