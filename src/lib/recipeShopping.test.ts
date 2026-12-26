import { describe, expect, it } from 'vitest'
import { reconcileRecipeLines, servingsForPlan, type RecipeLine } from './recipeShopping'

const curry = { servings: 2, ingredients: ['200 g de riz', '1 oignon', 'sel', "50 cl d'eau"] }
let nextId = 1
const line = (text: string, extra: Partial<RecipeLine> = {}): RecipeLine => ({ id: nextId++, text, checked: false, ...extra })

describe('portions prévues', () => {
  it('suit le nombre de personnes à table, sans couper un gâteau', () => {
    expect(servingsForPlan({ servings: 2, category: 'Plat' }, 4)).toBe(4)
    expect(servingsForPlan({ servings: 6, category: 'Plat' }, 2)).toBe(2)
    expect(servingsForPlan({ servings: 8, category: 'Sucré' }, 4)).toBe(8)
    expect(servingsForPlan({ servings: 4, category: 'Sucré' }, 6)).toBe(6)
    expect(servingsForPlan({ servings: 2, category: 'Plat' }, null)).toBe(2)
  })
})

describe('courses d’une recette prévue', () => {
  it('écrit les quantités pour toutes les portions', () => {
    expect(reconcileRecipeLines(curry, 4, [])).toEqual({ add: ['400 g de riz', '2 oignons', 'sel'], remove: [] })
  })

  it('ne touche à rien si le compte y est déjà', () => {
    expect(reconcileRecipeLines(curry, 4, [line('400 g de riz'), line('2 oignons'), line('Sel')])).toEqual({ add: [], remove: [] })
  })

  it('remplace une quantité pas encore achetée', () => {
    const lines = [line('200 g de riz'), line('1 oignon'), line('sel')]
    expect(reconcileRecipeLines(curry, 8, lines)).toEqual({
      add: ['800 g de riz', '4 oignons'],
      remove: [lines[0].id, lines[1].id],
    })
  })

  it('après des achats, n’ajoute que ce qui manque', () => {
    const lines = [line('200 g de riz', { checked: true }), line('1 oignon', { checked: true }), line('sel', { checked: true })]
    expect(reconcileRecipeLines(curry, 4, lines)).toEqual({ add: ['200 g de riz', '1 oignon'], remove: [] })
    expect(reconcileRecipeLines(curry, 2, lines)).toEqual({ add: [], remove: [] })
    expect(reconcileRecipeLines(curry, 1, lines)).toEqual({ add: [], remove: [] })
  })

  it('laisse les lignes de l’autre personne et les articles sans rapport', () => {
    const lines = [line('200 g de riz', { isOther: true }), line('1 oignon', { isOther: true }), line('sel', { isOther: true }), line('coriandre')]
    expect(reconcileRecipeLines(curry, 2, lines)).toEqual({ add: [], remove: [] })
  })

  it('compte deux fois un ingrédient écrit deux fois, et deux quantités du même aliment', () => {
    expect(reconcileRecipeLines({ servings: 4, ingredients: ['1 œuf', '1 œuf'] }, 4, []).add).toEqual(['2 œufs'])
    const tart = { servings: 4, ingredients: ['100 g de beurre', '50 g de beurre'] }
    expect(reconcileRecipeLines(tart, 4, [line('100 g de beurre'), line('50 g de beurre')])).toEqual({ add: [], remove: [] })
    expect(reconcileRecipeLines(tart, 4, [line('100 g de beurre', { checked: true }), line('50 g de beurre', { checked: true })])).toEqual({ add: [], remove: [] })
    // La ligne « 100 g » déjà là sert pour la seconde quantité.
    const lines = [line('100 g de beurre'), line('50 g de beurre')]
    expect(reconcileRecipeLines(tart, 8, lines)).toEqual({ add: ['200 g de beurre'], remove: [lines[1].id] })
  })
})
