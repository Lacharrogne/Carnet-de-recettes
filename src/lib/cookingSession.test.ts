import { describe, expect, it } from 'vitest'

import { isSessionFresh, restoreTimers, timerToShow, type CookingSession } from './cookingSession'
import { createTimer, tickTimers, toggleTimer } from './cookingTimers'

const HOUR = 3_600_000
const session = (timers: CookingSession['timers']): CookingSession => ({
  recipeId: '7',
  title: 'Gratin',
  stepIndex: 2,
  stepCount: 5,
  servings: 4,
  prepared: [0],
  timers,
  isOpen: true,
  savedAt: 0,
})

describe('restoreTimers', () => {
  it('remet un minuteur à l’heure après un rechargement', () => {
    const [timer] = restoreTimers([createTimer(1, '10 min', 600, 0, 0)], 240_000)
    expect(timer.remaining).toBe(360)
  })

  it('laisse un minuteur en pause tel quel', () => {
    const paused = toggleTimer(createTimer(1, '10 min', 600, 0, 0), 60_000)
    expect(restoreTimers([paused], HOUR)).toEqual([paused])
  })

  it('fait sonner une fois un minuteur échu pendant l’absence', () => {
    const restored = restoreTimers([createTimer(1, '10 min', 600, 0, 0)], HOUR)
    const first = tickTimers(restored, HOUR)
    expect(first.finished).toHaveLength(1)
    expect(tickTimers(first.timers, HOUR + 500).finished).toHaveLength(0)
  })
})

describe('isSessionFresh', () => {
  it('oublie une recette après six heures, sauf si un minuteur tourne encore', () => {
    expect(isSessionFresh(session([]), 5 * HOUR)).toBe(true)
    expect(isSessionFresh(session([]), 7 * HOUR)).toBe(false)
    expect(isSessionFresh(session([createTimer(1, '8 h', 8 * 3600, null, 0)]), 7 * HOUR)).toBe(true)
  })
})

describe('timerToShow', () => {
  it('montre le prochain à sonner', () => {
    expect(timerToShow([])).toBeNull()
    const timers = [createTimer(1, 'Four', 1800, 0, 0), createTimer(2, 'Pâtes', 600, 1, 0)]
    expect(timerToShow(timers)?.label).toBe('Pâtes')
  })
})
