import { describe, expect, it } from 'vitest'
import { missingStepIngredients, publishWarnings } from './publishChecks'

const missing = (ingredients: string[], ...steps: string[]) =>
  missingStepIngredients(ingredients, steps).map(({ name, step }) => `${name} ${step}`)

describe('missingStepIngredients', () => {
  it('retrouve l’huile et le parmesan oubliés de la salade de pâtes', () => {
    expect(
      missing(
        ['200g de pate crues', '150g de tomate', '100gr de Skyr ou fromage blanc', 'Sel, poivre', 'ail semoule', 'Ciboulette'],
        'Couper les tomates cerises en deux, puis réserver au frais.',
        'Mélanger avec du sel, du poivre, de l’ail en poudre et de la ciboulette.',
        'Étaler les pâtes. Ajouter un filet d’huile d’olive à l’aide d’un pinceau, puis enfourner.',
        'Ajouter le parmesan râpé sur les pâtes.',
      ),
    ).toEqual(['huile d’olive 3', 'parmesan 4'])
  })

  it('ne cite un aliment qu’une fois, à sa première étape', () => {
    expect(missing(['3 œufs'], 'Peler les poires.', 'Ajouter les poires.')).toEqual(['poire 1'])
  })

  it('accepte un nom plus large ou plus précis dans la liste', () => {
    expect(missing(['100 g de fromage râpé'], 'Parsemer d’emmental.')).toEqual([])
    expect(missing(['4 patates douces'], 'Écraser la chair des patates.')).toEqual([])
    expect(missing(['1 sachet de levure chimique'], 'Ajouter la levure.')).toEqual([])
    expect(missing(['200 g d’allumettes de bacon'], 'Faire dorer les lardons.')).toEqual([])
    expect(missing(['400 g de viande hachée'], 'Cuire le bœuf.')).toEqual([])
    expect(missing(['3 c. à soupe d’huile'], 'Chauffer l’huile d’olive.')).toEqual([])
    expect(missing(['Jus de citron'], 'Arroser de citron.')).toEqual([])
  })

  it.each([
    'Verser dans un moule beurré et fariné.',
    'Faire cuire dans une eau salée, mais pas trop longtemps.',
    'Ajouter 2 cuillères à café de sel, sans sucre.',
    'Former une boule grosse comme une pomme.',
    'Étaler la pâte et rouler les wraps bien serrés.',
    'Napper de crème et de sauce, puis servir avec des glaçons.',
  ])('ne donne pas de fausse alerte : « %s »', (step) => {
    expect(missing(['1 kg de riz'], step)).toEqual([])
  })

  it('ne dit rien tant que la liste est vide', () => {
    expect(missing(['', ' '], 'Ajouter le beurre.')).toEqual([])
  })
})

describe('publishWarnings', () => {
  it('signale la photo et les ingrédients, ou rien du tout', () => {
    const base = { ingredients: ['3 œufs'], steps: ['Battre les œufs.'] }
    expect(publishWarnings({ ...base, hasPhoto: true })).toEqual([])
    expect(publishWarnings({ ...base, hasPhoto: false })).toHaveLength(1)
    const [warning] = publishWarnings({ ...base, steps: ['Battre les œufs et le lait.'], hasPhoto: true })
    expect(warning).toContain('lait (étape 1)')
  })
})
