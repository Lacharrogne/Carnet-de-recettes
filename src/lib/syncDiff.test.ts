import { describe, expect, it } from 'vitest'

import { applyPlannerOp, diffHistory, diffPlanner, mergeHistory } from './syncDiff'
import { createEmptyPlanner, forgetPeople, placeRecipe } from './weeklyPlanner'
import type { CookingHistory } from './cookingHistory'

const plannerWith = (slots: Record<string, string>) => {
  const planner = createEmptyPlanner()
  for (const [path, recipeId] of Object.entries(slots)) {
    const [day, meal] = path.split('.')
    // @ts-expect-error chemin construit dans le test
    planner[day][meal] = recipeId
  }
  return planner
}

describe('diffPlanner', () => {
  it('ne produit rien quand rien ne change', () => {
    const p = plannerWith({ 'monday.lunch': '1' })
    expect(diffPlanner(p, p)).toEqual([])
  })

  it('écrit un créneau nouvellement rempli', () => {
    const ops = diffPlanner(createEmptyPlanner(), plannerWith({ 'monday.lunch': '7' }))
    expect(ops).toEqual([
      { type: 'set', day: 'monday', meal: 'lunch', recipeId: '7' },
    ])
  })

  it('vide un créneau qu’on efface', () => {
    const ops = diffPlanner(plannerWith({ 'friday.dinner': '3' }), createEmptyPlanner())
    expect(ops).toEqual([{ type: 'clear', day: 'friday', meal: 'dinner' }])
  })

  it('ne touche pas aux créneaux voisins (deux appareils, repas différents)', () => {
    const ops = diffPlanner(
      plannerWith({ 'monday.lunch': '1', 'thursday.dinner': '2' }),
      plannerWith({ 'monday.lunch': '9', 'thursday.dinner': '2' }),
    )
    expect(ops).toEqual([
      { type: 'set', day: 'monday', meal: 'lunch', recipeId: '9' },
    ])
  })

  it('n’envoie AUCUNE suppression sans état de référence', () => {
    // Le cas dangereux : sans savoir ce que contient le compte, vider des
    // créneaux effacerait le planning d'un autre appareil.
    expect(diffPlanner(null, createEmptyPlanner())).toEqual([])
  })

  it('remplit sans rien supprimer quand la référence est inconnue', () => {
    const ops = diffPlanner(null, plannerWith({ 'sunday.dessert': '5' }))
    expect(ops).toEqual([
      { type: 'set', day: 'sunday', meal: 'dessert', recipeId: '5' },
    ])
  })
})

describe('diffHistory', () => {
  const entry = (count: number, at = '2026-09-01T10:00:00.000Z') => ({
    count,
    lastCookedAt: at,
  })

  it('ne produit rien quand rien ne change', () => {
    const h: CookingHistory = { '1': entry(2) }
    expect(diffHistory(h, h)).toEqual([])
  })

  it('écrit un compteur qui augmente', () => {
    const ops = diffHistory({ '1': entry(1) }, { '1': entry(2) })
    expect(ops).toEqual([
      { type: 'set', recipeId: '1', count: 2, lastCookedAt: '2026-09-01T10:00:00.000Z' },
    ])
  })

  it('retire une recette sortie de l’historique', () => {
    const ops = diffHistory({ '1': entry(1) }, {})
    expect(ops).toEqual([{ type: 'delete', recipeId: '1' }])
  })

  it('n’envoie AUCUNE suppression sans état de référence', () => {
    expect(diffHistory(null, {})).toEqual([])
  })
})

describe('applyPlannerOp', () => {
  it('rejoue les différences jusqu’au nouvel état', () => {
    const before = plannerWith({ 'monday.lunch': '1', 'friday.dinner': '3' })
    const after = plannerWith({ 'monday.lunch': '2', 'sunday.dessert': '4' })
    expect(diffPlanner(before, after).reduce(applyPlannerOp, before)).toEqual(after)
  })
})

describe('mergeHistory', () => {
  const at = (day: number) => `2026-12-${String(day).padStart(2, '0')}T12:00:00.000Z`
  it('ajoute les plats cuisinés sur deux appareils', () => {
    expect(
      mergeHistory(
        { 7: { count: 3, lastCookedAt: at(1) } },
        { 7: { count: 4, lastCookedAt: at(20) } },
        { 7: { count: 5, lastCookedAt: at(18) }, 9: { count: 1, lastCookedAt: at(2) } },
      ),
    ).toEqual({ 7: { count: 6, lastCookedAt: at(20) }, 9: { count: 1, lastCookedAt: at(2) } })
  })

  it('retire un plat annulé ici, et garde le compte quand rien n’a changé', () => {
    const base = { 7: { count: 1, lastCookedAt: at(1) } }
    expect(mergeHistory(base, {}, base)).toEqual({})
    expect(mergeHistory(base, base, {})).toEqual({})
  })
})

describe('nombre de personnes d’un repas', () => {
  const at = (people?: number, recipeId = '17') =>
    placeRecipe(createEmptyPlanner(), 'monday', 'dinner', recipeId, people)
  const slot = { day: 'monday', meal: 'dinner', recipeId: '17' } as const

  it('part après la recette, et seulement s’il change', () => {
    expect(diffPlanner(createEmptyPlanner(), at(4))).toEqual([
      { type: 'set', ...slot },
      { type: 'people', ...slot, people: 4 },
    ])
    expect(diffPlanner(at(4), at(4))).toEqual([])
    expect(diffPlanner(at(4), at(3))).toEqual([{ type: 'people', ...slot, people: 3 }])
    expect(diffPlanner(at(4), forgetPeople(at(4)))).toEqual([{ type: 'people', ...slot, people: null }])
  })

  it('ne passe jamais à la recette suivante', () => {
    const replaced = placeRecipe(at(4), 'monday', 'dinner', '20')
    expect(replaced.monday.people).toBeUndefined()
    expect(diffPlanner(at(4), replaced)).toEqual([{ type: 'set', ...slot, recipeId: '20' }])
    // Même nombre pour la nouvelle recette : il est renvoyé, la base l'a oublié.
    expect(diffPlanner(at(4), at(4, '20'))).toHaveLength(2)
  })

  it('rejoue les différences, sans toucher à un repas changé ailleurs', () => {
    for (const [from, to] of [[createEmptyPlanner(), at(4)], [at(4), at()], [at(4), at(4, '20')], [at(4), createEmptyPlanner()]]) {
      expect(diffPlanner(from, to).reduce(applyPlannerOp, from)).toEqual(to)
    }
    const op = { type: 'people', ...slot, people: 4 } as const
    expect(applyPlannerOp(at(undefined, '20'), op)).toEqual(at(undefined, '20'))
    expect(applyPlannerOp(createEmptyPlanner(), op)).toEqual(createEmptyPlanner())
  })
})
