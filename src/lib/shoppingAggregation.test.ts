import { describe, expect, it } from 'vitest'

import type { ShoppingListItem } from '../services/shoppingList'
import {
  buildShoppingLines,
  getCurrentDateLabel,
  groupLinesByCategory,
} from './shoppingAggregation'

function makeItem(
  id: number,
  text: string,
  checked = false,
): ShoppingListItem {
  return {
    id,
    userId: 'user-1',
    recipeId: null,
    text,
    checked,
    createdAt: '2026-01-01T00:00:00.000Z',
  }
}

describe('buildShoppingLines', () => {
  it('renvoie une liste vide pour aucune entrée', () => {
    expect(buildShoppingLines([])).toEqual([])
  })

  it('regroupe deux fois le même ingrédient en une seule ligne', () => {
    const lines = buildShoppingLines([
      makeItem(1, '200 g de farine'),
      makeItem(2, '100 g de farine'),
    ])

    expect(lines).toHaveLength(1)
    expect(lines[0].items).toHaveLength(2)
    expect(lines[0].displayText.toLowerCase()).toContain('farine')
    expect(lines[0].displayText).toContain('300')
  })

  it('écrit une demie en fraction, même après une addition', () => {
    const texts = (list: string[]) => buildShoppingLines(list.map((text, id) => makeItem(id, text))).map((line) => line.displayText)
    expect(texts(['0,5 oignon'])).toEqual(['1/2 oignon'])
    expect(texts(['0,5 oignon', '1 oignon'])).toEqual(['1 1/2 oignon'])
  })

  describe('quantités à acheter pour les recettes', () => {
    const buy = (...list: string[]) =>
      buildShoppingLines(list.map((text, id) => ({ ...makeItem(id, text), recipeId: 7 }))).map((line) => line.displayText.replaceAll('\u00a0', ' ')).join(' | ')

    it.each([
      [['0,5 oignon'], '1 oignon (il en faut 1/2)'],
      [['1/2 oignon', '1 oignon'], '2 oignons (il en faut 1 1/2)'],
      [['0,5 oignon', '0,5 oignon'], '1 oignon'],
      [['0,33 concombre', '0,33 concombre', '0,33 concombre'], '1 concombre'],
      [['1,5 poireau'], '2 poireaux (il en faut 1 1/2)'],
      [['0,5 aubergines'], '1 aubergine (il en faut 1/2)'],
      [['0,17 chou rouge'], '1 chou rouge (il en faut environ 1/4)'],
      [['0,9 oignon'], '1 oignon'],
      [['1,5 pomme de terre'], '2 pommes de terre (il en faut 1 1/2)'],
      [['0,5 boîte de thon'], '1 boîte de thon (il en faut 1/2)'],
      [['0,5 sachet de levure', '1 sachet de levure'], '2 sachets de levure (il en faut 1 1/2)'],
      [['67 g de farine'], '70 g de farine'],
      [['133 g de farine'], '140 g de farine'],
      [['133g farine'], '140 g de farine'],
      [['100 g de riz', '133 g de riz'], '240 g de riz'],
      [['6,7 cl de crème'], '7 cl de crème'],
      [['1,33 kg de potiron'], '1,35 kg de potiron'],
      [['996 g de farine'], '1 kg de farine'],
    ])('%j → %s', (list, shown) => expect(buy(...list)).toBe(shown))

    it.each([
      '125 g de mozzarella', '2 g de safran', '200 g de farine', '3 oignons', '1/2 cuillère à café de sel', '1/2 pincée de sel', '1 1/2 gousse d’ail',
      '1/2 jus de citron', '1/2 noix de beurre', '1/2 zeste de citron', '1/2 truc inconnu',
    ])('ne change pas « %s »', (text) => expect(buy(text).toLowerCase()).toBe(text.toLowerCase()))

    it('garde un article tapé à la main comme il est écrit', () => {
      expect(buildShoppingLines([makeItem(1, '1/2 pastèque')])[0].displayText).toBe('1/2 pastèque')
      expect(buildShoppingLines([makeItem(1, '133 g de comté')])[0].displayText).toBe('133\u00a0g de comté')
    })
  })

  it('sépare des ingrédients différents sur des lignes distinctes', () => {
    const lines = buildShoppingLines([
      makeItem(1, '200 g de farine'),
      makeItem(2, '3 oeufs'),
    ])

    expect(lines).toHaveLength(2)
  })

  it('sépare les articles cochés des non cochés', () => {
    const lines = buildShoppingLines([
      makeItem(1, '200 g de farine', false),
      makeItem(2, '100 g de farine', true),
    ])

    expect(lines).toHaveLength(2)
  })
})

describe('groupLinesByCategory', () => {
  it('regroupe les lignes par catégorie', () => {
    const lines = buildShoppingLines([
      makeItem(1, '200 g de farine'),
      makeItem(2, '3 oeufs'),
    ])
    const sections = groupLinesByCategory(lines)

    expect(sections.length).toBeGreaterThan(0)
    const totalLines = sections.reduce(
      (total, section) => total + section.lines.length,
      0,
    )
    expect(totalLines).toBe(lines.length)
  })
})

describe('getCurrentDateLabel', () => {
  it('renvoie une date lisible contenant une année', () => {
    expect(getCurrentDateLabel()).toMatch(/\d{4}/)
  })
})
