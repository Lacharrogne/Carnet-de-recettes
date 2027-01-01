import type { Recipe } from '../types/recipe'

// Planning de repas de la semaine, persisté en localStorage.
// Source de vérité partagée (détail recette, planning, accueil).
//
// Depuis la refonte : chaque jour a ses 5 repas à part entière
// (petit déjeuner, déjeuner, goûter, dîner, dessert).

export type DayKey =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday'

export type MealKey = 'breakfast' | 'lunch' | 'snack' | 'dinner' | 'dessert'

/** Les recettes d'un jour et, pour certains repas, un nombre de personnes choisi. */
export type PlannedDay = Record<MealKey, string> & {
  people?: Partial<Record<MealKey, number>>
}

export type MealPlannerState = Record<DayKey, PlannedDay>

export const PLANNER_STORAGE_KEY = 'carnet-recettes-weekly-planner'

/**
 * Émis à chaque écriture du planning, avec le nouvel état complet en `detail`.
 * La couche de synchronisation (`lib/cloudSync.ts`) l'écoute pour répercuter
 * les changements sur le compte.
 */
export const PLANNER_CHANGE_EVENT = 'cr-planner-change'

/** Dernier planning, quand le navigateur refuse de le garder (mode privé). */
let unsaved: MealPlannerState | null = null

/**
 * **Le** point de passage pour écrire le planning.
 *
 * Tout passe par ici — écran de planning, ajout depuis une recette, génération
 * automatique — afin qu'aucune modification n'échappe à la synchronisation.
 */
export function persistPlanner(planner: MealPlannerState): void {
  if (typeof window === 'undefined') return

  try {
    window.localStorage.setItem(PLANNER_STORAGE_KEY, JSON.stringify(planner))
    unsaved = null
  } catch {
    // Stockage indisponible : on continue, la synchronisation prendra le relais.
    unsaved = planner
  }

  window.dispatchEvent(
    new CustomEvent<MealPlannerState>(PLANNER_CHANGE_EVENT, { detail: planner }),
  )
}

export const DAYS: { key: DayKey; label: string }[] = [
  { key: 'monday', label: 'Lundi' },
  { key: 'tuesday', label: 'Mardi' },
  { key: 'wednesday', label: 'Mercredi' },
  { key: 'thursday', label: 'Jeudi' },
  { key: 'friday', label: 'Vendredi' },
  { key: 'saturday', label: 'Samedi' },
  { key: 'sunday', label: 'Dimanche' },
]

/** Jour de la semaine d'une date, à l'heure de l'appareil. */
export const dayKeyOf = (date: Date): DayKey => DAYS[(date.getDay() + 6) % 7].key

/** Ce jour et les suivants, jusqu'au dimanche : le planning va du lundi au dimanche. */
export const daysFrom = (day: DayKey): DayKey[] =>
  DAYS.slice(DAYS.findIndex((item) => item.key === day)).map((item) => item.key)

/** « de jeudi à dimanche », ou « dimanche » pour un seul jour. */
export function describeDays(days: DayKey[]): string {
  const [first, last] = [days[0], days[days.length - 1]].map((day) => getDayLabel(day).toLowerCase())
  return first === last ? first : `de ${first} à ${last}`
}

export const MEALS: { key: MealKey; label: string; emoji: string }[] = [
  { key: 'breakfast', label: 'Petit déjeuner', emoji: '☕' },
  { key: 'lunch', label: 'Déjeuner', emoji: '☀️' },
  { key: 'snack', label: 'Goûter', emoji: '🍎' },
  { key: 'dinner', label: 'Dîner', emoji: '🌙' },
  { key: 'dessert', label: 'Dessert', emoji: '🍰' },
]

/** Repas « principaux » (utilisés pour la barre de progression de la semaine). */
export const MAIN_MEALS = MEALS.filter(
  (meal) => meal.key === 'lunch' || meal.key === 'dinner',
)

function createEmptyDay(): PlannedDay {
  return { breakfast: '', lunch: '', snack: '', dinner: '', dessert: '' }
}

export function createEmptyPlanner(): MealPlannerState {
  return {
    monday: createEmptyDay(),
    tuesday: createEmptyDay(),
    wednesday: createEmptyDay(),
    thursday: createEmptyDay(),
    friday: createEmptyDay(),
    saturday: createEmptyDay(),
    sunday: createEmptyDay(),
  }
}

export function getSavedPlanner(): MealPlannerState {
  if (typeof window === 'undefined') {
    return createEmptyPlanner()
  }
  if (unsaved) return unsaved

  try {
    const savedPlanner = window.localStorage.getItem(PLANNER_STORAGE_KEY)
    const emptyPlanner = createEmptyPlanner()

    if (!savedPlanner) {
      return emptyPlanner
    }

    // On fusionne chaque jour sur un jour vide : les anciens plannings
    // (déjeuner/dîner seulement) sont conservés, les nouveaux repas passent à ''.
    const parsed = JSON.parse(savedPlanner) as Record<
      string,
      Partial<PlannedDay> | undefined
    >

    const result = createEmptyPlanner()
    for (const day of DAYS) {
      result[day.key] = { ...emptyPlanner[day.key], ...(parsed[day.key] ?? {}) }
    }
    return result
  } catch {
    return createEmptyPlanner()
  }
}

/**
 * Pose une recette sur un repas (`''` le vide). `people` : nombre choisi pour ce
 * repas ; sans lui, le repas suit « À table ». L'ancien nombre ne reste jamais.
 */
export function placeRecipe(
  planner: MealPlannerState,
  day: DayKey,
  meal: MealKey,
  recipeId: string,
  people?: number | null,
): MealPlannerState {
  const { people: chosen = {}, ...meals } = planner[day]
  const others = { ...chosen }
  delete others[meal]
  if (recipeId && people) others[meal] = people

  return {
    ...planner,
    [day]: {
      ...meals,
      [meal]: recipeId,
      ...(Object.keys(others).length > 0 ? { people: others } : {}),
    },
  }
}

/** « À table » vient de changer : il vaut pour tous les repas prévus. */
export function forgetPeople(planner: MealPlannerState): MealPlannerState {
  const next = { ...planner }
  for (const { key } of DAYS) {
    next[key] = { ...planner[key] }
    delete next[key].people
  }
  return next
}

export function saveRecipeToPlanner(
  day: DayKey,
  meal: MealKey,
  recipeId: Recipe['id'],
  people?: number | null,
) {
  persistPlanner(placeRecipe(getSavedPlanner(), day, meal, String(recipeId), people))
}

/** Tous les IDs de recettes planifiées (tous jours, tous repas). */
export function getAllPlannedRecipeIds(planner: MealPlannerState): string[] {
  const ids: string[] = []
  for (const day of DAYS) {
    for (const meal of MEALS) {
      const value = planner[day.key][meal.key]
      if (value) ids.push(value)
    }
  }
  return ids
}

/** Déjeuners et dîners d'une semaine : le total de la progression. */
export const MAIN_MEALS_PER_WEEK = DAYS.length * MAIN_MEALS.length

/**
 * Ce que contient la semaine. `mainMeals` ne compte que les déjeuners et les
 * dîners ; `recipes` compte aussi petits déjeuners, goûters et desserts.
 */
export function countPlanned(planner: MealPlannerState, exists: (recipeId: string) => boolean = Boolean) {
  const isPlanned = (day: DayKey, meal: MealKey) =>
    Boolean(planner[day][meal]) && exists(planner[day][meal])
  const count = (meals: { key: MealKey }[]) =>
    DAYS.reduce((total, day) => total + meals.filter((meal) => isPlanned(day.key, meal.key)).length, 0)

  return {
    mainMeals: count(MAIN_MEALS),
    recipes: count(MEALS),
    days: DAYS.filter((day) => MEALS.some((meal) => isPlanned(day.key, meal.key))).length,
  }
}

export function isRecipeInPlanner(
  planner: MealPlannerState,
  recipeId: Recipe['id'],
): boolean {
  return getAllPlannedRecipeIds(planner).includes(String(recipeId))
}

export function getDayLabel(day: DayKey) {
  return DAYS.find((currentDay) => currentDay.key === day)?.label ?? day
}

export function getMealLabel(meal: MealKey) {
  return MEALS.find((currentMeal) => currentMeal.key === meal)?.label ?? meal
}
