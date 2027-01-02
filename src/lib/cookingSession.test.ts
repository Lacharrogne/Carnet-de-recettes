import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  fitSession, forgetCookingSession, isSessionFresh, loadCookingSession, restoreTimers, saveCookingSession, timerToShow, type CookingSession,
} from './cookingSession'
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

describe('fitSession', () => {
  const at = (stepIndex: number, timers: CookingSession['timers'] = []) => ({ ...session(timers), stepIndex })

  it('ne touche à rien si la recette n’a pas changé', () => {
    const current = at(4)
    expect(fitSession(current, 5)).toBe(current)
  })

  it.each([[4, 3, 2], [1, 3, 1], [4, 1, 0], [4, 8, 4]])('étape %d, %d étapes désormais : reprend à %d', (from, stepCount, stepIndex) => {
    expect(fitSession(at(from), stepCount)).toMatchObject({ stepIndex, stepCount, isOpen: true })
  })

  it('garde un minuteur sans citer une étape disparue', () => {
    const fitted = fitSession(at(4, [createTimer(1, 'Four', 600, 4, 0), createTimer(2, 'Pâtes', 600, 0, 0)]), 2)
    expect(fitted?.timers.map(({ label, stepIndex }) => [label, stepIndex])).toEqual([['Four', null], ['Pâtes', 0]])
  })

  it('plus aucune étape : rien à reprendre, sauf un minuteur', () => {
    expect(fitSession(at(2), 0)).toBeNull()
    expect(fitSession(at(2, [createTimer(1, 'Four', 600, 2, 0)]), 0)).toMatchObject({ isOpen: false, stepIndex: 0 })
  })
})

describe('forgetCookingSession', () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    })
    return () => vi.unstubAllGlobals()
  })
  const running = () => ({ ...session([createTimer(1, 'Four', 600, 0, Date.now())]), savedAt: Date.now() })

  it('efface la session et ses minuteurs, une seule fois', () => {
    saveCookingSession(running())
    expect(forgetCookingSession(7)).toBe(true)
    expect(loadCookingSession()).toBeNull()
    expect(forgetCookingSession(7)).toBe(false)
  })

  it('ne touche pas à une autre recette en cours', () => {
    saveCookingSession(running())
    expect(forgetCookingSession(8)).toBe(false)
    expect(loadCookingSession()?.recipeId).toBe('7')
  })
})
