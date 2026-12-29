import {
  DAYS,
  MEALS,
  placeRecipe,
  type DayKey,
  type MealKey,
  type MealPlannerState,
} from './weeklyPlanner'
import type { CookingHistory } from './cookingHistory'

/**
 * Calcul des différences entre l'état déjà synchronisé et le nouvel état.
 *
 * Logique **pure** et testée : c'est elle qui décide ce qui est écrit et surtout
 * ce qui est **supprimé** sur le compte. Une erreur ici effacerait des données
 * — d'où le choix de la sortir de la couche réseau pour pouvoir la vérifier.
 */

export type PlannerOp =
  | { type: 'set'; day: DayKey; meal: MealKey; recipeId: string }
  | { type: 'clear'; day: DayKey; meal: MealKey }
  /** Nombre de personnes de ce repas ; `null` : il suit « À table ». */
  | { type: 'people'; day: DayKey; meal: MealKey; recipeId: string; people: number | null }

export type HistoryOp =
  | { type: 'set'; recipeId: string; count: number; lastCookedAt: string }
  | { type: 'delete'; recipeId: string }

/**
 * La copie du navigateur peut-elle rejoindre le compte qui se connecte ?
 * Seulement si elle n'a jamais été rattachée à un compte (planning préparé
 * avant l'inscription).
 */
export function isLocalCopyMine(ownerId: string | null): boolean {
  return ownerId === null
}

/** Créneaux à écrire ou à vider pour passer de `previous` à `next`. */
export function diffPlanner(
  previous: MealPlannerState | null,
  next: MealPlannerState,
): PlannerOp[] {
  const ops: PlannerOp[] = []

  for (const day of DAYS) {
    for (const meal of MEALS) {
      const before = previous?.[day.key][meal.key] ?? ''
      const after = next[day.key][meal.key]

      // Une nouvelle recette repart sans nombre choisi (la base fait de même).
      const known = before === after ? previous?.[day.key].people?.[meal.key] : undefined
      const people = next[day.key].people?.[meal.key]
      const peopleOps: PlannerOp[] =
        after && known !== people
          ? [{ type: 'people', day: day.key, meal: meal.key, recipeId: after, people: people ?? null }]
          : []

      if (before === after) {
        ops.push(...peopleOps)
      } else if (after) {
        ops.push({ type: 'set', day: day.key, meal: meal.key, recipeId: after }, ...peopleOps)
      } else if (previous !== null) {
        // On ne vide un créneau que si on savait qu'il était rempli : sans état
        // de référence, on n'envoie aucune suppression.
        ops.push({ type: 'clear', day: day.key, meal: meal.key })
      }
    }
  }

  return ops
}

/** Entrées d'historique à écrire ou à retirer. */
export function diffHistory(
  previous: CookingHistory | null,
  next: CookingHistory,
): HistoryOp[] {
  const ops: HistoryOp[] = []
  const before = previous ?? {}

  for (const [recipeId, entry] of Object.entries(next)) {
    const old = before[recipeId]
    if (old && old.count === entry.count && old.lastCookedAt === entry.lastCookedAt) {
      continue
    }
    ops.push({
      type: 'set',
      recipeId,
      count: entry.count,
      lastCookedAt: entry.lastCookedAt,
    })
  }

  if (previous !== null) {
    for (const recipeId of Object.keys(before)) {
      if (!(recipeId in next)) {
        ops.push({ type: 'delete', recipeId })
      }
    }
  }

  return ops
}

export function applyPlannerOp(planner: MealPlannerState, op: PlannerOp): MealPlannerState {
  if (op.type === 'people') {
    // Le repas a changé ailleurs entre-temps : ce nombre ne le concerne plus.
    if (planner[op.day][op.meal] !== op.recipeId) return planner
    return placeRecipe(planner, op.day, op.meal, op.recipeId, op.people)
  }
  return placeRecipe(planner, op.day, op.meal, op.type === 'set' ? op.recipeId : '')
}

export function applyHistoryOp(history: CookingHistory, op: HistoryOp): CookingHistory {
  const next = { ...history }
  if (op.type === 'delete') delete next[op.recipeId]
  else next[op.recipeId] = { count: op.count, lastCookedAt: op.lastCookedAt }
  return next
}

/**
 * Reporte sur le compte les plats cuisinés sur cet appareil depuis `base`. Les
 * compteurs s'ajoutent : un plat fait ici et un autre ailleurs comptent deux fois.
 */
export function mergeHistory(
  base: CookingHistory,
  local: CookingHistory,
  remote: CookingHistory,
): CookingHistory {
  const next = { ...remote }
  for (const op of diffHistory(base, local)) {
    const { recipeId } = op
    const added = (local[recipeId]?.count ?? 0) - (base[recipeId]?.count ?? 0)
    const count = (remote[recipeId]?.count ?? 0) + added
    if (count <= 0) {
      delete next[recipeId]
      continue
    }
    const dates = [remote[recipeId]?.lastCookedAt, local[recipeId]?.lastCookedAt].filter(
      (date): date is string => Boolean(date),
    )
    next[recipeId] = {
      count,
      lastCookedAt: dates.reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a)),
    }
  }
  return next
}
