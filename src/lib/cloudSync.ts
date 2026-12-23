import { supabase } from './supabase'
import {
  COOKING_CHANGE_EVENT,
  getCookingHistory,
  replaceLocalHistory,
  type CookingHistory,
} from './cookingHistory'
import {
  DAYS,
  MEALS,
  PLANNER_CHANGE_EVENT,
  getSavedPlanner,
  persistPlanner,
  type MealPlannerState,
} from './weeklyPlanner'
import {
  clearMealSlot,
  fetchMealPlan,
  upsertMealSlot,
} from '../services/mealPlanService'
import {
  deleteCookingEntry,
  fetchCookingHistory,
  upsertCookingEntry,
} from '../services/cookingHistoryService'
import { diffHistory, diffPlanner, isLocalCopyMine } from './syncDiff'
import { onReturn } from './onReturn'

/**
 * Synchronise le planning de repas et l'historique de cuisine avec le compte.
 *
 * Le principe : **l'écran reste instantané**. On continue d'écrire dans le
 * navigateur (affichage immédiat), et cette couche répercute ensuite les
 * changements sur le compte, créneau par créneau.
 *
 * À la connexion :
 *  - si le compte a déjà un planning, il fait foi et remplace la copie locale ;
 *  - s'il est vide et qu'un planning traîne dans le navigateur, ce dernier est
 *    **poussé vers le compte** — personne ne perd ce qu'il avait avant la
 *    synchronisation.
 *
 * Au retour dans l'appli, les changements qui n'avaient pas pu partir (réseau
 * coupé) sont renvoyés ; sinon on relit le compte, qu'un autre appareil a pu
 * modifier.
 *
 * Ce module s'initialise au chargement (importé par `main.tsx`), comme
 * `installPrompt` : il doit être en place avant tout rendu.
 */

let currentUserId: string | null = null

/** Dernier état connu du compte, pour ne pousser que ce qui change. */
let syncedPlanner: MealPlannerState | null = null
let syncedHistory: CookingHistory | null = null

/** Compte auquel appartient la copie gardée dans ce navigateur. */
const OWNER_KEY = 'cr-sync-owner'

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

/** Empêche l'écho : les écritures venant du compte ne repartent pas vers lui. */
let applyingRemote = false

const isEmptyPlanner = (planner: MealPlannerState) =>
  DAYS.every((day) => MEALS.every((meal) => !planner[day.key][meal.key]))

/* ------------------------------------------------------------------ */
/*  Connexion : on réconcilie le navigateur et le compte               */
/* ------------------------------------------------------------------ */

async function pushWholePlanner(userId: string, planner: MealPlannerState) {
  for (const day of DAYS) {
    for (const meal of MEALS) {
      const recipeId = planner[day.key][meal.key]
      if (recipeId) {
        await upsertMealSlot(userId, day.key, meal.key, recipeId)
      }
    }
  }
}

async function pushWholeHistory(userId: string, history: CookingHistory) {
  for (const [recipeId, entry] of Object.entries(history)) {
    await upsertCookingEntry(userId, recipeId, entry.count, entry.lastCookedAt)
  }
}

function applyRemote(apply: () => void) {
  applyingRemote = true
  try {
    apply()
  } finally {
    applyingRemote = false
  }
}

async function hydrateFromAccount(userId: string) {
  const [remotePlanner, remoteHistory] = await Promise.all([
    fetchMealPlan(userId),
    fetchCookingHistory(userId),
  ])

  // Lecture impossible : on garde la copie locale et on ne pousse rien, pour
  // ne pas écraser le compte sur la foi d'une information incomplète.
  if (remotePlanner === null || remoteHistory === null) return

  // Une copie déjà rattachée à un compte ne repart jamais vers le compte : si
  // celui-ci est vide, c'est qu'on l'a vidé ailleurs, ou que la copie
  // appartient à quelqu'un d'autre sur le même appareil.
  const canAdoptLocal = isLocalCopyMine(readOwner())

  const localPlanner = getSavedPlanner()
  if (canAdoptLocal && isEmptyPlanner(remotePlanner) && !isEmptyPlanner(localPlanner)) {
    // Première synchronisation : le planning du navigateur rejoint le compte.
    await pushWholePlanner(userId, localPlanner)
    syncedPlanner = localPlanner
  } else {
    applyRemote(() => persistPlanner(remotePlanner))
    syncedPlanner = remotePlanner
  }

  const localHistory = getCookingHistory()
  const remoteIsEmpty = Object.keys(remoteHistory).length === 0
  if (canAdoptLocal && remoteIsEmpty && Object.keys(localHistory).length > 0) {
    await pushWholeHistory(userId, localHistory)
    syncedHistory = localHistory
  } else {
    applyRemote(() => replaceLocalHistory(remoteHistory))
    syncedHistory = remoteHistory
  }

  rememberOwner(userId)
}

/* ------------------------------------------------------------------ */
/*  Changements locaux : on ne pousse que les différences              */
/* ------------------------------------------------------------------ */

async function pushPlannerDiff(userId: string, next: MealPlannerState) {
  const previous = syncedPlanner
  const ops = diffPlanner(previous, next)
  syncedPlanner = next

  for (const op of ops) {
    const isSaved =
      op.type === 'set'
        ? await upsertMealSlot(userId, op.day, op.meal, op.recipeId)
        : await clearMealSlot(userId, op.day, op.meal)

    if (!isSaved && syncedPlanner && userId === currentUserId) {
      // Créneau resté à l'ancienne valeur sur le compte : il repartira au
      // prochain changement ou au retour du réseau.
      syncedPlanner = {
        ...syncedPlanner,
        [op.day]: {
          ...syncedPlanner[op.day],
          [op.meal]: previous?.[op.day][op.meal] ?? '',
        },
      }
    }
  }
}

async function pushHistoryDiff(userId: string, next: CookingHistory) {
  const ops = diffHistory(syncedHistory, next)
  syncedHistory = next

  for (const op of ops) {
    if (op.type === 'set') {
      await upsertCookingEntry(userId, op.recipeId, op.count, op.lastCookedAt)
    } else {
      await deleteCookingEntry(userId, op.recipeId)
    }
  }
}

/** Renvoie ce qui n'était pas parti, puis relit le compte si tout est à jour. */
async function refreshFromAccount(userId: string, isIdle: () => boolean) {
  if (!syncedPlanner || !syncedHistory) {
    await hydrateFromAccount(userId)
    return
  }

  const localPlanner = getSavedPlanner()
  if (diffPlanner(syncedPlanner, localPlanner).length > 0) {
    await pushPlannerDiff(userId, localPlanner)
    return
  }

  const [remotePlanner, remoteHistory] = await Promise.all([
    fetchMealPlan(userId),
    fetchCookingHistory(userId),
  ])
  if (userId !== currentUserId || !isIdle()) return

  if (remotePlanner && diffPlanner(syncedPlanner, remotePlanner).length > 0) {
    syncedPlanner = remotePlanner
    applyRemote(() => persistPlanner(remotePlanner))
  }
  if (remoteHistory && diffHistory(syncedHistory, remoteHistory).length > 0) {
    syncedHistory = remoteHistory
    applyRemote(() => replaceLocalHistory(remoteHistory))
  }
}

/* ------------------------------------------------------------------ */
/*  Branchement                                                        */
/* ------------------------------------------------------------------ */

if (typeof window !== 'undefined') {
  window.addEventListener(PLANNER_CHANGE_EVENT, (event) => {
    if (applyingRemote || !currentUserId) return
    const next = (event as CustomEvent<MealPlannerState>).detail
    if (!next) return
    void pushPlannerDiff(currentUserId, next)
  })

  window.addEventListener(COOKING_CHANGE_EVENT, () => {
    if (applyingRemote || !currentUserId) return
    void pushHistoryDiff(currentUserId, getCookingHistory())
  })

  onReturn((isIdle) => {
    if (currentUserId) void refreshFromAccount(currentUserId, isIdle)
  })

  window.addEventListener('online', () => {
    if (currentUserId) void refreshFromAccount(currentUserId, () => false)
  })

  supabase.auth.onAuthStateChange((_event, session) => {
    const userId = session?.user?.id ?? null
    if (userId === currentUserId) return

    currentUserId = userId
    syncedPlanner = null
    syncedHistory = null

    if (userId) {
      void hydrateFromAccount(userId)
    }
  })
}
