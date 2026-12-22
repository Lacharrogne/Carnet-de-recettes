import { describe, expect, it } from 'vitest'
import { adjustTimer, canShorten, createTimer, findStepTimer, tickTimers, toggleTimer } from './cookingTimers'

const START = 1_000_000

describe('minuteurs du mode cuisine', () => {
  it('fait avancer plusieurs minuteurs et ne signale la fin qu’une fois', () => {
    const four = createTimer(1, '30 min', 1800, 0, START)
    const pates = createTimer(2, '10 min', 600, 1, START + 60_000)

    const first = tickTimers([four, pates], START + 660_000)
    expect(first.timers.map((timer) => timer.remaining)).toEqual([1140, 0])
    expect(first.finished.map((timer) => timer.id)).toEqual([2])

    expect(tickTimers(first.timers, START + 661_000).finished).toEqual([])
  })

  it('reste juste après une mise en veille', () => {
    const timer = createTimer(1, '5 min', 300, 0, START)
    expect(tickTimers([timer], START + 3_600_000).finished).toHaveLength(1)
  })

  it('met en pause, reprend, puis relance une fois terminé', () => {
    const paused = toggleTimer(createTimer(1, '5 min', 300, 0, START), START + 100_000)
    expect(paused).toMatchObject({ remaining: 200, endsAt: null })
    expect(tickTimers([paused], START + 900_000).timers[0].remaining).toBe(200)

    const resumed = toggleTimer(paused, START + 900_000)
    expect(resumed.endsAt).toBe(START + 1_100_000)

    const done = tickTimers([resumed], START + 1_100_000).timers[0]
    expect(toggleTimer(done, START + 1_200_000)).toMatchObject({ remaining: 300, endsAt: START + 1_500_000 })
  })

  it('ajoute et retire une minute, en marche comme en pause', () => {
    const timer = createTimer(1, '5 min', 300, 0, START)
    expect(adjustTimer(timer, 60, START)).toMatchObject({ duration: 360, remaining: 360, endsAt: START + 360_000 })
    expect(adjustTimer(toggleTimer(timer, START), -60, START)).toMatchObject({ remaining: 240, endsAt: null })
  })

  it('ne termine pas un minuteur en retirant du temps', () => {
    const timer = tickTimers([createTimer(1, '1 min', 60, 0, START)], START + 20_000).timers[0]
    expect(canShorten(timer, 60)).toBe(false)
    expect(adjustTimer(timer, -60, START + 20_000)).toBe(timer)
  })

  it('repart pour une minute quand le plat n’est pas assez cuit', () => {
    const done = tickTimers([createTimer(1, '5 min', 300, 0, START)], START + 300_000).timers[0]
    expect(adjustTimer(done, 60, START + 310_000)).toMatchObject({ duration: 60, remaining: 60, endsAt: START + 370_000 })
  })

  it('retrouve le minuteur en cours d’une étape', () => {
    const timer = createTimer(1, '5 min', 300, 2, START)
    expect(findStepTimer([timer], 2, '5 min')).toBe(timer)
    expect(findStepTimer([timer], 1, '5 min')).toBeUndefined()
    expect(findStepTimer([{ ...timer, remaining: 0, endsAt: null }], 2, '5 min')).toBeUndefined()
  })
})
