import {
  DAYS,
  MAIN_MEALS,
  createEmptyPlanner,
  type MealPlannerState,
} from './weeklyPlanner'
import { checkRecipe, type DietKey } from './dietFilters'
import { getRecipeNutrition } from './recipeNutrition'
import type { Recipe } from '../types/recipe'

/**
 * Génère une semaine de repas « équilibrée » à partir d'un pool de recettes.
 * Chaque jour reçoit ses 5 repas à part entière : petit déjeuner, déjeuner,
 * goûter, dîner, dessert — remplis depuis les catégories adaptées quand elles
 * existent (les repas sans candidat restent vides).
 *
 * Options « intelligentes » (toutes facultatives) :
 * - `diets` : ne garder que les recettes qui respectent ces régimes sans réserve
 *   (celles « à vérifier » sont données par `recipesToCheck`, jamais placées),
 * - `economical` : privilégier les recettes les moins chères (mode éco),
 * - `avoidRecipeIds` : éviter ces recettes (ex. celles de la semaine passée).
 */

export type GenerateOptions = {
  diets?: DietKey[]
  economical?: boolean
  avoidRecipeIds?: Set<number>
}

// Catégories peu adaptées à un déjeuner/dîner principal.
const NON_MAIN_CATEGORIES = ['Petit-déjeuner', 'Sucré', 'Boisson']

function shuffle<T>(array: T[]): T[] {
  const copy = [...array]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/**
 * Garde les recettes qui respectent tous les régimes demandés, sans ingrédient à
 * vérifier. S'il n'y en a aucune, le repas reste vide : on ne propose jamais de
 * viande à la place.
 */
function filterByDiets(pool: Recipe[], diets: DietKey[]): Recipe[] {
  return pool.filter((recipe) => checkRecipe(recipe, diets).status === 'ok')
}

/** Recettes écartées du remplissage parce qu'un ingrédient est à vérifier, à citer à l'écran. */
export function recipesToCheck(pool: Recipe[], diets: DietKey[]) {
  return pool.flatMap((recipe) => {
    const { status, toCheck } = checkRecipe(recipe, diets)
    return status === 'check' ? [{ recipe, toCheck }] : []
  })
}

/** Mélange aléatoire, ou tri par coût croissant (avec aléa) en mode éco. */
function orderPool(pool: Recipe[], economical: boolean): Recipe[] {
  if (!economical) return shuffle(pool)

  return [...pool]
    .map((recipe) => {
      const cost = getRecipeNutrition(recipe).costPerServing || 99
      return { recipe, score: cost * (0.8 + Math.random() * 0.4) }
    })
    .sort((a, b) => a.score - b.score)
    .map((entry) => entry.recipe)
}

type PickContext = {
  /** Recettes déjà servies dans la journée. */
  today: Set<number>
  /** Catégories à éviter si possible (déjeuner et dîner variés). */
  categories?: Set<string>
}

/**
 * Pioche tournante : la recette la moins servie de la semaine, si possible pas
 * celle de la semaine passée ni une catégorie déjà prise ce jour-là. Au-delà de
 * `maxUses` fois dans la semaine, le repas reste vide.
 */
function createPicker(
  items: Recipe[],
  { economical, avoid, maxUses = Infinity }: { economical: boolean; avoid?: Set<number>; maxUses?: number },
) {
  const bag = orderPool(items, economical)
  const uses = new Map<number, number>()

  return function pick({ today, categories }: PickContext): Recipe | null {
    let best: Recipe | null = null
    let bestScore = Infinity

    for (const recipe of bag) {
      const used = uses.get(recipe.id) ?? 0
      if (used >= maxUses || today.has(recipe.id)) continue
      const score =
        used * 100 + (avoid?.has(recipe.id) ? 10 : 0) + (categories?.has(recipe.category) ? 1 : 0)
      if (score < bestScore) {
        best = recipe
        bestScore = score
      }
    }

    if (!best) return null
    uses.set(best.id, (uses.get(best.id) ?? 0) + 1)
    today.add(best.id)
    return best
  }
}

export function generateWeeklyPlan(
  pool: Recipe[],
  options: GenerateOptions = {},
): MealPlannerState {
  const planner = createEmptyPlanner()

  if (pool.length === 0) {
    return planner
  }

  const { diets = [], economical = false, avoidRecipeIds } = options

  const dietPool = filterByDiets(pool, diets)

  const mains = dietPool.filter(
    (recipe) => !NON_MAIN_CATEGORIES.includes(recipe.category),
  )
  const breakfastPool = dietPool.filter(
    (recipe) => recipe.category === 'Petit-déjeuner',
  )
  const sweetPool = dietPool.filter((recipe) => recipe.category === 'Sucré')

  const pickerOptions = { economical, avoid: avoidRecipeIds }
  // Au-delà de trois fois, mieux vaut une case vide que le même plat tous les jours.
  const pickMain = createPicker(mains, { ...pickerOptions, maxUses: 3 })
  const pickBreakfast = createPicker(breakfastPool, pickerOptions)
  // Avec deux gâteaux au carnet, on ne remplit pas quatorze goûters et desserts.
  const pickSweet = createPicker(sweetPool, { ...pickerOptions, maxUses: 2 })

  const set = (recipe: Recipe | null) => (recipe ? String(recipe.id) : '')

  for (const day of DAYS) {
    const today = new Set<number>()
    const categories = new Set<string>()

    const breakfast = pickBreakfast({ today })
    const lunch = pickMain({ today, categories })
    if (lunch) categories.add(lunch.category)
    const dinner = pickMain({ today, categories })
    const snack = pickSweet({ today })
    const dessert = pickSweet({ today })

    planner[day.key] = {
      breakfast: set(breakfast),
      lunch: set(lunch),
      snack: set(snack),
      dinner: set(dinner),
      dessert: set(dessert),
    }
  }

  return planner
}

/** IDs des recettes principales (déjeuner/dîner) — pour l'évitement inter-semaines. */
export function getMainRecipeIds(planner: MealPlannerState): number[] {
  const ids = new Set<number>()
  for (const day of DAYS) {
    for (const meal of MAIN_MEALS) {
      const value = planner[day.key][meal.key]
      if (value) ids.add(Number(value))
    }
  }
  return [...ids]
}
