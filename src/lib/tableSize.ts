import type { Recipe } from '../types/recipe'
import { readStoredUser, supabase } from './supabase'
import { DAYS, MEALS, type DayKey, type MealKey, type MealPlannerState } from './weeklyPlanner'
import { servingsForPlan } from './recipeShopping'

/**
 * Nombre de personnes à table, choisi dans le planning. Gardé dans la fiche du
 * compte (`user_metadata`), donc le même sur tous les appareils.
 */
export const MAX_TABLE = 12

export function getTableSize(): number | null {
  const value: unknown = readStoredUser()?.user_metadata?.table_size
  return typeof value === 'number' && value >= 1 && value <= MAX_TABLE ? Math.round(value) : null
}

export async function saveTableSize(size: number | null) {
  const { error } = await supabase.auth.updateUser({ data: { table_size: size } })
  if (error) throw error
}

type Planned = Pick<Recipe, 'id' | 'servings' | 'category'>

/**
 * **Le** nombre de personnes d'un repas prévu : celui choisi en l'ajoutant,
 * sinon « À table », sinon celui de la recette. Le planning, son bilan, la
 * fiche et la liste de courses passent tous par ici.
 */
export function mealPeople(
  planner: MealPlannerState,
  day: DayKey,
  meal: MealKey,
  recipe: Planned,
  table = getTableSize(),
) {
  return planner[day].people?.[meal] ?? servingsForPlan(recipe, table)
}

/** Nombre de personnes de chaque repas où la recette est prévue. */
export function peopleOf(planner: MealPlannerState, recipe: Planned, table = getTableSize()) {
  return DAYS.flatMap(({ key: day }) =>
    MEALS.filter(({ key: meal }) => planner[day][meal] === String(recipe.id)).map(({ key: meal }) =>
      mealPeople(planner, day, meal, recipe, table),
    ),
  )
}

/** « 4 pers. », ou « 2 et 4 pers. » si la recette est prévue pour des nombres différents. */
export function peopleLabel(people: number[]) {
  const numbers = [...new Set(people)].sort((a, b) => a - b)
  const last = numbers.pop()
  return `${numbers.length > 0 ? `${numbers.join(', ')} et ` : ''}${last} pers.`
}

/** Portions à acheter pour toutes les fois où la recette est prévue. */
export function plannedServings(
  planner: MealPlannerState,
  recipe: Planned,
  table = getTableSize(),
) {
  return peopleOf(planner, recipe, table).reduce((total, people) => total + people, 0)
}
