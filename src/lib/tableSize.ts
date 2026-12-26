import type { Recipe } from '../types/recipe'
import { readStoredUser, supabase } from './supabase'
import { getAllPlannedRecipeIds, type MealPlannerState } from './weeklyPlanner'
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

/** Portions à acheter pour toutes les fois où la recette est prévue. */
export function plannedServings(
  planner: MealPlannerState,
  recipe: Pick<Recipe, 'id' | 'servings' | 'category'>,
  table = getTableSize(),
) {
  const times = getAllPlannedRecipeIds(planner).filter((id) => id === String(recipe.id)).length
  return times * servingsForPlan(recipe, table)
}
