import { describe, expect, it } from 'vitest'
import { followRecipeEdit, reconcileRecipeLines, servingsForPlan, type OwnedLine, type RecipeLine } from './recipeShopping'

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

describe('recette modifiée', () => {
  const cake = { servings: 4, ingredients: ['20 g de beurre', '200 g de farine', '2 œufs', 'sel'] }
  const edit = (...ingredients: string[]) => ({ servings: 4, ingredients })
  const own = (text: string, checked = false, author = 'moi'): OwnedLine => ({ id: nextId++, text, checked, author })
  const planned = { author: 'moi', before: 2, after: 2 }
  const butter40 = edit('40 g de beurre', '200 g de farine', '2 œufs', 'sel')
  const forTwo = () => [own('10 g de beurre'), own('100 g de farine'), own('1 œuf'), own('sel')]
  const nothing = { add: [], update: [], remove: [] }

  it('corrige seulement la quantité qui change', () => {
    const lines = forTwo()
    expect(followRecipeEdit(cake, butter40, lines, planned)).toEqual({
      ...nothing,
      update: [{ id: lines[0].id, text: '20 g de beurre' }],
    })
    expect(followRecipeEdit(cake, cake, lines, planned)).toEqual(nothing)
  })

  it('ajoute, retire et remplace un ingrédient', () => {
    const lines = forTwo()
    const next = edit('20 g de margarine', '200 g de farine', '2 œufs', 'sel')
    expect(followRecipeEdit(cake, next, lines, planned).update).toEqual([{ id: lines[0].id, text: '10 g de margarine' }])
    expect(followRecipeEdit(cake, edit('200 g de farine', '2 œufs', 'sel'), lines, planned)).toEqual({
      ...nothing,
      remove: [lines[0].id],
    })
    expect(followRecipeEdit(cake, edit(...cake.ingredients, '100 g de sucre'), lines, planned)).toEqual({
      ...nothing,
      add: [{ text: '50 g de sucre', author: 'moi' }],
    })
    // Un ingrédient de plus en tête de liste ne décale pas les autres.
    expect(followRecipeEdit(cake, edit('1 citron', ...butter40.ingredients), lines, planned)).toEqual({
      add: [{ text: '0,5 citron', author: 'moi' }],
      update: [{ id: lines[0].id, text: '20 g de beurre' }],
      remove: [],
    })
  })

  it('ne touche jamais une ligne cochée et ajoute ce qui manque', () => {
    const lines = [own('10 g de beurre', true), own('100 g de farine', true), own('1 œuf', true), own('sel', true)]
    expect(followRecipeEdit(cake, butter40, lines, planned)).toEqual({ ...nothing, add: [{ text: '10 g de beurre', author: 'moi' }] })
    // Il en faut moins, ou plus du tout : rien à acheter, rien à enlever.
    expect(followRecipeEdit(cake, edit('10 g de beurre', '200 g de farine', '2 œufs', 'sel'), lines, planned)).toEqual(nothing)
    expect(followRecipeEdit(cake, edit('200 g de farine', '2 œufs', 'sel'), lines, planned)).toEqual(nothing)
    // 15 g pour 2 : 10 g sont pris, ce n'est pas un nombre entier de personnes.
    const butter30 = edit('30 g de beurre', '200 g de farine', '2 œufs', 'sel')
    expect(followRecipeEdit(cake, butter30, lines, planned).add).toEqual([{ text: '5 g de beurre', author: 'moi' }])
    // Le planning, relu ensuite, tombe sur le même compte.
    const after = [...lines, own('5 g de beurre')]
    expect(reconcileRecipeLines(butter30, 2, after)).toEqual({ add: [], remove: [] })
  })

  it('complète un achat déjà commencé', () => {
    const lines = [own('10 g de beurre', true), own('10 g de beurre')]
    const four = { author: 'moi', before: 4, after: 4 }
    expect(followRecipeEdit(cake, butter40, lines, four).update).toEqual([{ id: lines[1].id, text: '30 g de beurre' }])
    expect(followRecipeEdit(cake, edit('10 g de beurre', '200 g de farine', '2 œufs', 'sel'), lines, four).remove).toEqual([lines[1].id])
  })

  it('ne remet pas un ingrédient enlevé de la liste à la main', () => {
    const lines = [own('10 g de beurre'), own('1 œuf')]
    expect(followRecipeEdit(cake, edit('40 g de beurre', '400 g de farine', '2 œufs', 'sel'), lines, planned)).toEqual({
      ...nothing,
      update: [{ id: lines[0].id, text: '20 g de beurre' }],
    })
  })

  it('suit la recette sans planning pour un ingrédient ajouté seul', () => {
    const lines = [own('20 g de beurre')]
    const free = { author: 'moi', before: 0, after: 0 }
    expect(followRecipeEdit(cake, edit(...butter40.ingredients, '1 citron'), lines, free)).toEqual({
      ...nothing,
      update: [{ id: lines[0].id, text: '40 g de beurre' }],
    })
  })

  it('garde le nombre de personnes quand la recette change de portions', () => {
    const lines = forTwo()
    const { update } = followRecipeEdit(cake, { ...cake, servings: 2 }, lines, planned)
    expect(update.map((item) => item.text)).toEqual(['20 g de beurre', '200 g de farine', '2 œufs'])
  })

  it('liste partagée : chacun garde sa part et ses lignes', () => {
    const lines = [
      own('10 g de beurre', false, 'lea'), own('100 g de farine', false, 'lea'), own('1 œuf', false, 'lea'), own('sel', false, 'lea'),
      own('5 g de beurre'), own('50 g de farine'), own('0,5 œuf'),
    ]
    // Léa : 2 portions. Moi : 3 prévues, dont 2 déjà apportées par Léa.
    const me = { author: 'moi', before: 3, after: 3 }
    expect(followRecipeEdit(cake, butter40, lines, me)).toEqual({
      ...nothing,
      update: [{ id: lines[0].id, text: '20 g de beurre' }, { id: lines[4].id, text: '10 g de beurre' }],
    })
    // Seule Léa l'a prévue : le nouvel ingrédient est ajouté à son nom.
    expect(followRecipeEdit(cake, edit(...cake.ingredients, '100 g de sucre'), lines.slice(0, 4), { author: 'moi', before: 0, after: 0 }).add)
      .toEqual([{ text: '50 g de sucre', author: 'lea' }])
    // Tous les deux, au même repas : une seule fois.
    expect(followRecipeEdit(cake, edit(...cake.ingredients, '100 g de sucre'), lines.slice(0, 4), planned).add)
      .toEqual([{ text: '50 g de sucre', author: 'lea' }])
  })
})
