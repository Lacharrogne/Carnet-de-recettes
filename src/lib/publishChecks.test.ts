import { describe, expect, it } from 'vitest'
import { missingStepIngredients, missingUnits, publishWarnings, tagWarnings } from './publishChecks'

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
    const base = { ingredients: ['3 œufs'], steps: ['Battre les œufs.'], tags: ['Rapide', 'Healthy'], minutes: 30, servings: 4 }
    expect(publishWarnings({ ...base, hasPhoto: true })).toEqual([])
    expect(publishWarnings({ ...base, hasPhoto: false })).toHaveLength(1)
    const [warning] = publishWarnings({ ...base, steps: ['Battre les œufs et le lait.'], hasPhoto: true })
    expect(warning).toContain('lait (étape 1)')
  })
  it('ajoute les unités oubliées et les étiquettes', () => {
    const warnings = publishWarnings({
      hasPhoto: true, ingredients: ['80 de farine'], steps: ['Verser la farine.'], tags: ['Rapide'], minutes: 55, servings: 4,
    })
    expect(warnings).toHaveLength(2)
  })
})

describe('missingUnits', () => {
  const plain = (...ingredients: string[]) => missingUnits(ingredients).map((text) => text.replace(/\u00a0/g, ' '))

  it('propose les grammes', () => {
    expect(plain('80 de beurre')).toEqual(['80 de beurre : voulez-vous dire 80 g ?'])
    expect(plain('80 de farine')).toEqual(['80 de farine : voulez-vous dire 80 g ?'])
    expect(plain(' 250 farine ')).toEqual(['250 farine : voulez-vous dire 250 g ?'])
    expect(plain('80 à 100 d’emmental râpé')).toEqual(['80 à 100 d’emmental râpé : voulez-vous dire 80 à 100 g ?'])
  })

  it('ne choisit pas entre ml et cl pour un liquide', () => {
    expect(plain('25 de crème liquide')).toEqual(['25 de crème liquide : voulez-vous dire 25 ml, ou 25 cl ?'])
  })

  it.each([
    '80 g de beurre', '80g de beurre', '50gr d’oignon rouge', '25 cl crème fraiche', '1,5 litre d’eau', '3 œufs', '12 crevettes',
    '30 olives', '10 sucres', '12 carrés de chocolat', '12 feuilles de menthe', '1/2 concombre', '2/3 d’un bocal de tomates séchées',
    '2 cuillères à café de levure', '1 de chaque', '70 % de cacao', '200 g de farine type 55', 'sel', 'Farine', '',
  ])('ne dit rien de « %s »', (ingredient) => {
    expect(missingUnits([ingredient])).toEqual([])
  })
})

describe('tagWarnings', () => {
  const pasta = { tags: ['Healthy', 'Rapide'], minutes: 30, servings: 2, ingredients: ['200 g de pâtes crues', '180 g de thon'] }

  it('« Rapide » tient jusqu’à 30 minutes comprises', () => {
    expect(tagWarnings(pasta)).toEqual([])
    expect(tagWarnings({ ...pasta, minutes: 31 })).toHaveLength(1)
    expect(tagWarnings({ ...pasta, minutes: 55 })[0]).toContain('55 min')
    expect(tagWarnings({ ...pasta, tags: [], minutes: 55 })).toEqual([])
  })

  it('« Healthy » se juge par personne, au-delà du seuil seulement', () => {
    const sugar = (grams: number) => tagWarnings({ ...pasta, servings: 1, ingredients: [`${grams} g de sucre`] })
    expect(sugar(175)).toEqual([]) // 700 kcal tout juste
    expect(sugar(176)[0]).toMatch(/environ 704 kcal par personne/)
    expect(tagWarnings(pasta)).toEqual([])
    expect(tagWarnings({ ...pasta, servings: 1 })).toHaveLength(1)
    expect(tagWarnings({ ...pasta, servings: 1, tags: [] })).toEqual([])
  })
})
