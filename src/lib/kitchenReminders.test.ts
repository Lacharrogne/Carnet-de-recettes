import { describe, expect, it } from 'vitest'

import { buildKitchenReminders } from './kitchenReminders'

const titles: Record<string, string> = { '1': 'Tarte aux poireaux', '2': 'Soupe', '3': 'Lasagnes' }
const titleOf = (id: string) => titles[id] ?? null

// Jeudi 17 décembre 2026.
const morning = new Date(2026, 11, 17, 9)
const evening = new Date(2026, 11, 17, 18)
const planner = { thursday: { lunch: '1', dinner: '2' }, friday: { dinner: '3' } }

describe('buildKitchenReminders', () => {
  it('rappelle le midi et le soir le matin', () => {
    const texts = buildKitchenReminders(planner, titleOf, 0, morning).map((r) => r.text)
    expect(texts).toEqual(['Ce midi : Tarte aux poireaux', 'Ce soir : Soupe', 'Demain : Lasagnes'])
  })

  it("n'annonce plus le midi l'après-midi", () => {
    const texts = buildKitchenReminders(planner, titleOf, 0, evening).map((r) => r.text)
    expect(texts[0]).toBe('Ce soir : Soupe')
  })

  it('parle de la liste de courses pour demain', () => {
    const last = buildKitchenReminders(planner, titleOf, 4, evening).at(-1)
    expect(last).toMatchObject({
      text: 'Demain : Lasagnes. 4 articles sur votre liste de courses',
      to: '/shopping-list',
    })
  })

  it('ignore une recette introuvable et un planning vide', () => {
    expect(buildKitchenReminders({ thursday: { dinner: '99' } }, titleOf, 0, evening)).toEqual([])
    expect(buildKitchenReminders({}, titleOf, 3, evening)).toEqual([])
  })
})
