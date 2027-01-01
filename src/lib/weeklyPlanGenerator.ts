import {
  DAYS,
  MAIN_MEALS,
  MEALS,
  createEmptyPlanner,
  getAllPlannedRecipeIds,
  placeRecipe,
  type DayKey,
  type MealKey,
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
 * - `avoidRecipeIds` : éviter ces recettes (ex. celles de la semaine passée),
 * - `repeat` : `never` une seule fois par semaine, les cases qui manquent restent
 *   vides ; `some` trois fois au plus ; `asNeeded` autant qu'il faut pour remplir
 *   les déjeuners et les dîners, jamais deux fois le même jour,
 * - `days` : les jours à remplir, les autres gardent les repas de `base`,
 * - `keepMeals` : ne remplir que les cases vides de ces jours.
 */

export type GenerateOptions = {
  diets?: DietKey[]
  economical?: boolean
  avoidRecipeIds?: Set<number>
  repeat?: 'never' | 'some' | 'asNeeded'
  days?: DayKey[]
  base?: MealPlannerState
  keepMeals?: boolean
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

/** Une copie porte le nom de l'originale : à table, c'est le même plat. */
const dishOf = (recipe: Recipe) => recipe.title.trim().toLowerCase()

type PickContext = {
  /** Plats déjà servis dans la journée. */
  today: Set<string>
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
  uses: Map<string, number>,
  { economical, avoid, maxUses }: { economical: boolean; avoid?: Set<number>; maxUses: number },
) {
  const bag = orderPool(items, economical)

  return function pick({ today, categories }: PickContext): Recipe | null {
    let best: Recipe | null = null
    let bestScore = Infinity

    for (const recipe of bag) {
      const used = uses.get(dishOf(recipe)) ?? 0
      if (used >= maxUses || today.has(dishOf(recipe))) continue
      const score =
        used * 100 + (avoid?.has(recipe.id) ? 10 : 0) + (categories?.has(recipe.category) ? 1 : 0)
      if (score < bestScore) {
        best = recipe
        bestScore = score
      }
    }

    if (!best) return null
    uses.set(dishOf(best), (uses.get(dishOf(best)) ?? 0) + 1)
    today.add(dishOf(best))
    return best
  }
}

const MAX_USES = {
  never: { mains: 1, breakfasts: 1, sweets: 1 },
  // Au-delà de trois fois, mieux vaut une case vide que le même plat tous les jours.
  // Avec deux gâteaux au carnet, on ne remplit pas quatorze goûters et desserts.
  some: { mains: 3, breakfasts: Infinity, sweets: 2 },
  asNeeded: { mains: Infinity, breakfasts: Infinity, sweets: 2 },
}

export function generateWeeklyPlan(
  pool: Recipe[],
  options: GenerateOptions = {},
): MealPlannerState {
  const {
    diets = [],
    economical = false,
    avoidRecipeIds,
    repeat = 'some',
    days = DAYS.map((day) => day.key),
    base = createEmptyPlanner(),
    keepMeals = false,
  } = options

  let planner = { ...base }
  if (!keepMeals) for (const day of days) planner[day] = createEmptyPlanner()[day]

  const dietPool = filterByDiets(pool, diets)
  const inCategory = (category: string) => dietPool.filter((recipe) => recipe.category === category)
  const mains = dietPool.filter((recipe) => !NON_MAIN_CATEGORIES.includes(recipe.category))

  // Les repas gardés comptent : un plat servi lundi ne revient pas jeudi.
  const dishes = new Map(pool.map((recipe) => [String(recipe.id), dishOf(recipe)]))
  const uses = new Map<string, number>()
  for (const id of getAllPlannedRecipeIds(planner)) {
    const dish = dishes.get(id)
    if (dish) uses.set(dish, (uses.get(dish) ?? 0) + 1)
  }

  const limits = MAX_USES[repeat]
  const picker = (items: Recipe[], maxUses: number) =>
    createPicker(items, uses, { economical, avoid: avoidRecipeIds, maxUses })
  const pickMain = picker(mains, limits.mains)
  const pickBreakfast = picker(inCategory('Petit-déjeuner'), limits.breakfasts)
  const pickSweet = picker(inCategory('Sucré'), limits.sweets)

  for (const day of days) {
    const kept = MEALS.map((meal) => dishes.get(planner[day][meal.key])).filter((dish) => dish !== undefined)
    const today = new Set<string>(kept)
    const categories = new Set<string>()

    const fill = (meal: MealKey, pick: () => Recipe | null) => {
      if (planner[day][meal]) return null
      const recipe = pick()
      if (recipe) planner = placeRecipe(planner, day, meal, String(recipe.id))
      return recipe
    }

    fill('breakfast', () => pickBreakfast({ today }))
    const lunch = fill('lunch', () => pickMain({ today, categories }))
    if (lunch) categories.add(lunch.category)
    fill('dinner', () => pickMain({ today, categories }))
    fill('snack', () => pickSweet({ today }))
    fill('dessert', () => pickSweet({ today }))
  }

  return planner
}

/** Déjeuners et dîners encore vides parmi ces jours. */
export const countEmptyMains = (planner: MealPlannerState, days: DayKey[]) =>
  days.reduce((total, day) => total + MAIN_MEALS.filter((meal) => !planner[day][meal.key]).length, 0)

/** Recettes posées par le remplissage : celles des cases qui ont été écrites. */
export function placedRecipeIds(before: MealPlannerState, after: MealPlannerState, days: DayKey[], keepMeals = false) {
  const ids = days.flatMap((day) =>
    MEALS.filter((meal) => !keepMeals || !before[day][meal.key]).map((meal) => after[day][meal.key]),
  )
  return [...new Set(ids.filter(Boolean))]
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
