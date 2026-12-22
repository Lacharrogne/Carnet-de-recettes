/**
 * Minuteurs du mode cuisine : plusieurs à la fois (le four pendant que les
 * pâtes cuisent). Chacun se cale sur une heure de fin, jamais sur un compteur :
 * il reste juste quand le téléphone met la page en veille. Tout est pur et testé.
 */

export type CookingTimer = {
  id: number
  label: string
  /** Étape d'où il a été lancé, `null` pour un minuteur libre. */
  stepIndex: number | null
  /** Durée totale en secondes, réglages compris. */
  duration: number
  /** Secondes restantes, à jour au dernier passage de `tickTimers`. */
  remaining: number
  /** Heure de fin (ms) ; `null` en pause ou terminé. */
  endsAt: number | null
}

export function createTimer(
  id: number,
  label: string,
  seconds: number,
  stepIndex: number | null,
  now: number,
): CookingTimer {
  return { id, label, stepIndex, duration: seconds, remaining: seconds, endsAt: now + seconds * 1000 }
}

function secondsLeft(timer: CookingTimer, now: number): number {
  return timer.endsAt === null ? timer.remaining : Math.max(0, Math.ceil((timer.endsAt - now) / 1000))
}

/** Met les minuteurs à l'heure et rend ceux qui viennent de se terminer (à faire sonner une fois). */
export function tickTimers(timers: CookingTimer[], now: number) {
  const finished: CookingTimer[] = []
  const next = timers.map((timer) => {
    if (timer.endsAt === null) return timer
    const remaining = secondsLeft(timer, now)
    if (remaining === 0) {
      const done = { ...timer, remaining: 0, endsAt: null }
      finished.push(done)
      return done
    }
    return remaining === timer.remaining ? timer : { ...timer, remaining }
  })
  return { timers: next, finished }
}

/** Pause, reprise, ou nouveau départ quand le minuteur est terminé. */
export function toggleTimer(timer: CookingTimer, now: number): CookingTimer {
  if (timer.endsAt !== null) return { ...timer, remaining: secondsLeft(timer, now), endsAt: null }
  const seconds = timer.remaining > 0 ? timer.remaining : timer.duration
  return { ...timer, remaining: seconds, endsAt: now + seconds * 1000 }
}

/** Peut-on encore enlever ce temps ? Un minuteur ne se termine jamais d'un coup de « − ». */
export function canShorten(timer: CookingTimer, seconds: number): boolean {
  return timer.remaining > seconds
}

/**
 * Ajoute ou retire du temps. Terminé, « + 1 min » relance pour une minute :
 * le plat n'est pas tout à fait cuit.
 */
export function adjustTimer(timer: CookingTimer, delta: number, now: number): CookingTimer {
  const left = secondsLeft(timer, now)
  if (left === 0) {
    return delta > 0 ? { ...timer, duration: delta, remaining: delta, endsAt: now + delta * 1000 } : timer
  }
  if (left + delta <= 0) return timer
  return {
    ...timer,
    duration: Math.max(left + delta, timer.duration + delta),
    remaining: left + delta,
    endsAt: timer.endsAt === null ? null : timer.endsAt + delta * 1000,
  }
}

/** Le minuteur déjà lancé pour cette durée de cette étape, pour ne pas le lancer deux fois. */
export function findStepTimer(timers: CookingTimer[], stepIndex: number, label: string) {
  return timers.find((timer) => timer.stepIndex === stepIndex && timer.label === label && timer.remaining > 0)
}
