/**
 * Recette en cours de cuisson, gardée sur l'appareil : étape, ingrédients prêts
 * et minuteurs survivent à un rechargement ou à un changement de page. Pur et
 * testé, sauf la lecture et l'écriture locales en fin de fichier.
 */
import type { CookingTimer } from './cookingTimers'

export type CookingSession = {
  recipeId: string
  title: string
  stepIndex: number
  stepCount: number
  servings: number
  prepared: number[]
  timers: CookingTimer[]
  /** Mode cuisine affiché : on y revient directement après un rechargement. */
  isOpen: boolean
  savedAt: number
}

const MAX_AGE_MS = 6 * 60 * 60 * 1000

/** Remet les minuteurs à l'heure ; un minuteur échu sonnera au prochain passage de l'horloge. */
export function restoreTimers(timers: CookingTimer[], now: number): CookingTimer[] {
  return timers.map((timer) =>
    timer.endsAt === null
      ? timer
      : { ...timer, remaining: Math.max(1, Math.ceil((timer.endsAt - now) / 1000)) },
  )
}

/** Encore utile ? Un minuteur en marche garde la session au-delà de six heures. */
export function isSessionFresh(session: CookingSession, now: number): boolean {
  return (
    now - session.savedAt <= MAX_AGE_MS ||
    session.timers.some((timer) => timer.endsAt !== null && timer.endsAt > now)
  )
}

/**
 * Accorde la session à la recette telle qu'elle est maintenant : des étapes
 * retirées ramènent à la dernière qui existe. `null` s'il n'y a plus rien à suivre.
 */
export function fitSession(session: CookingSession, stepCount: number): CookingSession | null {
  if (stepCount === session.stepCount && session.stepIndex < stepCount) return session
  if (stepCount === 0 && session.timers.length === 0) return null
  return {
    ...session,
    stepCount,
    stepIndex: Math.max(0, Math.min(session.stepIndex, stepCount - 1)),
    isOpen: session.isOpen && stepCount > 0,
    // Le minuteur continue, sans citer une étape qui n'existe plus.
    timers: session.timers.map((timer) =>
      timer.stepIndex !== null && timer.stepIndex >= stepCount ? { ...timer, stepIndex: null } : timer,
    ),
  }
}

/** Le minuteur à montrer : `done` s'il y en a un de terminé, sinon le prochain à sonner. */
export function timerToShow(timers: CookingTimer[]): CookingTimer | null {
  if (timers.length === 0) return null
  return [...timers].sort((a, b) => a.remaining - b.remaining)[0]
}

const STORAGE_KEY = 'cr-cooking-session'

export function loadCookingSession(now: number = Date.now()): CookingSession | null {
  try {
    const session = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as CookingSession | null
    if (!session || !Array.isArray(session.timers) || !isSessionFresh(session, now)) return null
    return { ...session, timers: restoreTimers(session.timers, now) }
  } catch {
    return null
  }
}

export function saveCookingSession(session: CookingSession | null) {
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* stockage indisponible : la recette reste en mémoire */
  }
}

/** Recette supprimée ou plus accessible : oublie sa session et ses minuteurs. `true` s'il y en avait une. */
export function forgetCookingSession(recipeId: number | string): boolean {
  if (loadCookingSession()?.recipeId !== String(recipeId)) return false
  saveCookingSession(null)
  return true
}
