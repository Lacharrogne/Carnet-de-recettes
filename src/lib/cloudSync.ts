import { supabase } from './supabase'
import { createAccountSync } from './accountSync'
import {
  COOKING_CHANGE_EVENT,
  getCookingHistory,
  replaceLocalHistory,
} from './cookingHistory'
import {
  DAYS,
  MEALS,
  PLANNER_CHANGE_EVENT,
  getSavedPlanner,
  persistPlanner,
} from './weeklyPlanner'
import {
  clearMealSlot,
  fetchMealPlan,
  setMealPeople,
  upsertMealSlot,
} from '../services/mealPlanService'
import {
  deleteCookingEntry,
  fetchCookingHistory,
  upsertCookingEntry,
} from '../services/cookingHistoryService'
import {
  applyHistoryOp,
  applyPlannerOp,
  diffHistory,
  diffPlanner,
  isLocalCopyMine,
  mergeHistory,
} from './syncDiff'
import { onReturn } from './onReturn'

/**
 * Synchronise le planning de repas et l'historique de cuisine avec le compte.
 * L'écran écrit dans le navigateur ; `accountSync` envoie les différences et
 * garde ce qui n'a pas pu partir, même si l'appli est fermée entre-temps.
 *
 * Ce module s'initialise au chargement (importé par `main.tsx`), comme
 * `installPrompt` : il doit être en place avant tout rendu.
 */

/** Compte auquel appartient la copie gardée dans ce navigateur. */
const OWNER_KEY = 'cr-sync-owner'

/**
 * Une copie déjà rattachée à un compte ne repart jamais vers un autre : si
 * celui-ci est vide, c'est qu'on l'a vidé ailleurs, ou que la copie appartient
 * à quelqu'un d'autre sur le même appareil. Lu une fois par connexion.
 */
let canAdopt = false
let connectedUserId: string | null = null

function readOwner(): string | null {
  try {
    return window.localStorage.getItem(OWNER_KEY)
  } catch {
    return null
  }
}

function rememberOwner(userId: string) {
  try {
    window.localStorage.setItem(OWNER_KEY, userId)
  } catch {
    // Stockage indisponible : on fera comme à la première connexion.
  }
}

const plannerSync = createAccountSync({
  storageKey: 'cr-planner-synced',
  read: getSavedPlanner,
  write: persistPlanner,
  fetch: fetchMealPlan,
  send: (userId, op) =>
    op.type === 'set'
      ? upsertMealSlot(userId, op.day, op.meal, op.recipeId)
      : op.type === 'people'
        ? setMealPeople(userId, op.day, op.meal, op.recipeId, op.people)
        : clearMealSlot(userId, op.day, op.meal),
  diff: diffPlanner,
  apply: applyPlannerOp,
  merge: (base, local, remote) => diffPlanner(base, local).reduce(applyPlannerOp, remote),
  isEmpty: (planner) => DAYS.every((day) => MEALS.every((meal) => !planner[day.key][meal.key])),
  canAdopt: () => canAdopt,
})

const historySync = createAccountSync({
  storageKey: 'cr-history-synced',
  read: getCookingHistory,
  write: replaceLocalHistory,
  fetch: fetchCookingHistory,
  send: (userId, op) =>
    op.type === 'set'
      ? upsertCookingEntry(userId, op.recipeId, op.count, op.lastCookedAt)
      : deleteCookingEntry(userId, op.recipeId),
  diff: diffHistory,
  apply: applyHistoryOp,
  merge: mergeHistory,
  isEmpty: (history) => Object.keys(history).length === 0,
  canAdopt: () => canAdopt,
})

if (typeof window !== 'undefined') {
  window.addEventListener(PLANNER_CHANGE_EVENT, () => void plannerSync.localChanged())
  window.addEventListener(COOKING_CHANGE_EVENT, () => void historySync.localChanged())

  const refresh = (isIdle: () => boolean) => {
    void plannerSync.refresh(isIdle)
    void historySync.refresh(isIdle)
  }
  onReturn(refresh)
  // Réseau revenu : on envoie ce qui attendait, sans toucher à l'écran.
  window.addEventListener('online', () => refresh(() => false))

  supabase.auth.onAuthStateChange((_event, session) => {
    const userId = session?.user?.id ?? null
    if (userId === connectedUserId) return
    connectedUserId = userId
    canAdopt = isLocalCopyMine(readOwner())
    void Promise.all([plannerSync.setUser(userId), historySync.setUser(userId)]).then(() => {
      // Le compte n'a pas pu être lu : la copie n'appartient encore à personne.
      if (userId && plannerSync.isReady(userId) && historySync.isReady(userId)) rememberOwner(userId)
    })
  })
}
