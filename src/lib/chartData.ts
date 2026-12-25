import { DAYS, MEALS, type DayKey, type MealPlannerState } from './weeklyPlanner'
import type { Recipe, RecipeCategory } from '../types/recipe'

/**
 * Données des graphiques du planning. Fonctions pures, testées dans
 * `chartData.test.ts` : les composants de `components/charts/` ne font que
 * dessiner ce qui est calculé ici.
 */

export type Macros = { kcal: number; prot: number; carb: number; fat: number }

/** Nutrition par portion d'une recette, ou null si rien n'est reconnu. */
export type NutritionOf = (recipe: Recipe) => Macros | null

export type DayNutrition = {
  key: DayKey
  /** « Lun », « Mar »… */
  label: string
  name: string
  kcal: number
  /** Repas planifiés ce jour-là (toutes recettes, reconnues ou non). */
  meals: number
}

export type WeekNutrition = {
  days: DayNutrition[]
  /** Moyenne des jours qui ont au moins un repas estimé. */
  average: number
  /** Index du jour le plus copieux (-1 si aucun). */
  peakIndex: number
}

/** Calories estimées (par personne) de chaque jour du planning. */
export function buildWeekNutrition(
  planner: MealPlannerState,
  recipesById: Map<string, Recipe>,
  nutritionOf: NutritionOf,
): WeekNutrition {
  const days = DAYS.map((day) => {
    let kcal = 0
    let meals = 0
    for (const meal of MEALS) {
      const recipeId = planner[day.key]?.[meal.key]
      if (!recipeId) continue
      meals += 1
      const recipe = recipesById.get(recipeId)
      const nutrition = recipe ? nutritionOf(recipe) : null
      if (nutrition) kcal += nutrition.kcal
    }
    return { key: day.key, label: day.label.slice(0, 3), name: day.label.toLowerCase(), kcal, meals }
  })

  const counted = days.filter((day) => day.kcal > 0)
  const average = counted.length ? Math.round(counted.reduce((sum, day) => sum + day.kcal, 0) / counted.length) : 0
  let peakIndex = -1
  days.forEach((day, index) => {
    if (day.kcal > 0 && (peakIndex < 0 || day.kcal > days[peakIndex].kcal)) peakIndex = index
  })

  return { days, average, peakIndex }
}

/** Ordre fixe des catégories : une catégorie garde toujours sa couleur. */
export const CATEGORY_ORDER: RecipeCategory[] = ['Plat', 'Entrée', 'Végétarien', 'Petit-déjeuner', 'Sucré', 'Boisson']

export type CategoryShare = { category: RecipeCategory; count: number; share: number }

/**
 * Répartition par catégorie d'une liste pondérée (repas planifiés, plats
 * cuisinés…). Triée par poids décroissant ; les catégories absentes sont
 * omises.
 */
export function buildCategoryMix(items: { recipe: Recipe; weight: number }[]): CategoryShare[] {
  const counts = new Map<RecipeCategory, number>()
  let total = 0
  for (const { recipe, weight } of items) {
    if (!(weight > 0)) continue
    counts.set(recipe.category, (counts.get(recipe.category) ?? 0) + weight)
    total += weight
  }
  if (total === 0) return []
  return CATEGORY_ORDER.filter((category) => counts.has(category))
    .map((category) => ({ category, count: counts.get(category) ?? 0, share: (counts.get(category) ?? 0) / total }))
    .sort((a, b) => b.count - a.count || CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category))
}

/** Repas planifiés de la semaine, sous forme pondérée (une ligne par repas). */
export function plannedMeals(planner: MealPlannerState, recipesById: Map<string, Recipe>) {
  const items: { recipe: Recipe; weight: number }[] = []
  for (const day of DAYS) {
    for (const meal of MEALS) {
      const recipe = recipesById.get(planner[day.key]?.[meal.key] ?? '')
      if (recipe) items.push({ recipe, weight: 1 })
    }
  }
  return items
}

/** Graduations « rondes » d'un axe (0 inclus, dernière ≥ max). */
export function niceTicks(max: number, target = 3): number[] {
  if (!(max > 0)) return [0]
  const rough = max / target
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((candidate) => candidate >= rough) ?? rough
  const ticks: number[] = []
  for (let value = 0; value < max + step - 1e-9; value += step) ticks.push(Math.round(value * 100) / 100)
  return ticks
}

/**
 * Conseil tiré de la variété des repas : une catégorie qui écrase les autres,
 * aucun repas végétarien sur une semaine bien remplie, ou un bravo.
 */
export function varietyAdvice(
  mix: CategoryShare[],
  // Un plat sans viande compte, même rangé dans « Plat ».
  hasVegetarianMeal = mix.some((item) => item.category === 'Végétarien'),
): string {
  const total = mix.reduce((sum, item) => sum + item.count, 0)
  if (total === 0) return ''
  const [top] = mix
  if (total >= 4 && top.share >= 0.6) {
    return `${top.count} repas sur ${total} sont dans « ${top.category} » : pensez à varier.`
  }
  if (total >= 5 && !hasVegetarianMeal) {
    return 'Aucun repas végétarien cette semaine : une idée pour alléger le menu ?'
  }
  return mix.length > 1
    ? `Semaine variée : ${mix.length} catégories au menu sur ${total} repas.`
    : `${total} repas planifié${total > 1 ? 's' : ''} pour l’instant.`
}
