import { DAYS, MEALS, placeRecipe, type MealKey, type MealPlannerState } from './weeklyPlanner'

const AT_MEAL: Record<MealKey, string> = {
  breakfast: 'au petit déjeuner',
  lunch: 'au déjeuner',
  snack: 'au goûter',
  dinner: 'au dîner',
  dessert: 'au dessert',
}

/** « mercredi au dîner et jeudi au déjeuner », avec le nombre de repas. */
function plannedMeals(planner: MealPlannerState, recipeId: number) {
  return DAYS.flatMap(({ key: day, label }) =>
    MEALS.filter(({ key }) => planner[day][key] === String(recipeId)).map(
      ({ key }) => `${label.toLowerCase()} ${AT_MEAL[key]}`,
    ),
  )
}

/** Ce que la fenêtre annonce avant de supprimer une recette. */
export function deletionMessage(
  recipe: { id: number; title: string },
  planner: MealPlannerState,
  /** Lignes de la liste de courses venant de cette recette. */
  lines: { checked: boolean }[],
): string {
  const meals = plannedMeals(planner, recipe.id)
  const last = meals.pop()
  const parts = [`Voulez-vous vraiment supprimer la recette «\u00a0${recipe.title}\u00a0»\u00a0? Cette action est définitive.`]
  if (last) {
    parts.push(
      meals.length > 0
        ? `Elle est prévue ${meals.join(', ')} et ${last}. Ces repas et leurs ingrédients seront retirés.`
        : `Elle est prévue ${last}. Ce repas et ses ingrédients seront retirés.`,
    )
  } else if (lines.some((line) => !line.checked)) {
    parts.push('Ses ingrédients seront retirés de la liste de courses.')
  }
  if (lines.some((line) => line.checked)) parts.push('Les articles déjà cochés restent dans la liste.')
  return parts.join(' ')
}

/** Le planning sans cette recette. */
export function forgetRecipe(planner: MealPlannerState, recipeId: number): MealPlannerState {
  let next = planner
  for (const { key: day } of DAYS) {
    for (const { key: meal } of MEALS) {
      if (planner[day][meal] === String(recipeId)) next = placeRecipe(next, day, meal, '')
    }
  }
  return next
}
