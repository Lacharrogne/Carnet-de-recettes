import { describe, expect, it } from 'vitest'
import { displayFractions, displayUnits } from './displayUnits'

const shown = (text: string) => displayUnits(text).replaceAll('\u00a0', ' ')

describe('displayUnits', () => {
  it.each([
    ['200g de pate crues', '200 g de pate crues'],
    ['50gr d’oignon rouge', '50 g d’oignon rouge'],
    ['50 gr. de beurre', '50 g de beurre'],
    ['100 grammes de sucre', '100 g de sucre'],
    ['1 kilo de moules', '1 kg de moules'],
    ['1,5 litre d’eau', '1,5 l d’eau'],
    ['25CL de lait', '25 cl de lait'],
    ['200-250g de riz', '200-250 g de riz'],
    ['1/2l de lait', '1/2 l de lait'],
    ['½ l de lait', '½ l de lait'],
  ])('%s → %s', (text, expected) => expect(shown(text)).toBe(expected))

  it.each([
    ['1 càc de moutarde', '1 cuillère à café de moutarde'],
    ['2 c. à soupe d’huile', '2 cuillères à soupe d’huile'],
    ['1 c.à.s. de miel', '1 cuillère à soupe de miel'],
    ['3 cs de farine', '3 cuillères à soupe de farine'],
    ['1/2 cc de sel', '1/2 cuillère à café de sel'],
    ['2 cuillères à café de levure', '2 cuillères à café de levure'],
  ])('%s → %s', (text, expected) => expect(shown(text)).toBe(expected))

  it.each([
    '2 gros oignons', '3 citrons', '4 grenades', '2 cubes de bouillon', '1 cuisse de canard', '2 carottes',
    '2 petits-suisses 0% MG', 'Enfourner 30 minutes à 180°C.', '3 langoustines', 'sel, poivre', '80 de beurre',
  ])('ne touche pas à « %s »', (text) => expect(displayUnits(text)).toBe(text))

  it('garde le nombre et son unité sur la même ligne', () => {
    expect(displayUnits('200 g de riz')).toBe('200\u00a0g de riz')
  })
})

describe('fractions de la liste de courses', () => {
  it.each([
    ['0,5 oignon', '1/2 oignon'],
    ['1,5 citron', '1 1/2 citron'],
    ['0.25 chou rouge', '1/4 chou rouge'],
    ['0,33 concombre', '1/3 concombre'],
    ['2,67 courgettes', '2 2/3 courgettes'],
    ['0,5 cuillère à café de sel', '1/2 cuillère à café de sel'],
    ['0,5 gousse d’ail', '1/2 gousse d’ail'],
  ])('%s → %s', (written, shown) => expect(displayFractions(written)).toBe(shown))

  it.each(['0,5 l de lait', '1,5\u00a0kg de riz', '12,5 cl de crème', '0,4 oignon', '3 œufs', '1/2 oignon', 'sel'])(
    'garde %s',
    (written) => expect(displayFractions(written)).toBe(written),
  )
})
