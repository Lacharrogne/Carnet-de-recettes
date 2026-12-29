import { describe, expect, it } from 'vitest'

import {
  analyzeRecipe,
  getUniqueIngredients,
  ingredientMatches,
  normalizeText,
  parseFridgeIngredients,
  recipeUsesIngredient,
} from './fridgeMatching'
import { singularizeText } from './shoppingAggregation'
import type { Recipe } from '../types/recipe'

function makeRecipe(ingredients: string[]): Recipe {
  return {
    id: 1,
    userId: null,
    title: 'Test',
    category: 'Plat',
    difficulty: 'Facile',
    prepTime: 0,
    cookTime: 0,
    servings: 1,
    description: '',
    image: '',
    imageUrl: null,
    tags: [],
    ingredients,
    steps: [],
    relatedRecipeIds: [],
    status: 'published',
  }
}

describe('normalizeText', () => {
  it('retire accents, casse et ligature œ', () => {
    expect(normalizeText('Œufs Frais')).toBe('oeufs frais')
    expect(normalizeText('Crème Fraîche')).toBe('creme fraiche')
  })
})

describe('singularizeText', () => {
  it('retire le pluriel des mots longs', () => {
    expect(singularizeText('tomates oeufs')).toBe('tomate oeuf')
  })

  it('épargne les mots courts', () => {
    expect(singularizeText('ris')).toBe('ris')
  })
})

describe('parseFridgeIngredients', () => {
  it('découpe sur virgules, points-virgules et retours ligne', () => {
    expect(parseFridgeIngredients('tomates, oignon\nail; riz')).toEqual([
      'tomates',
      'oignon',
      'ail',
      'riz',
    ])
  })

  it('déduplique et ignore le vide', () => {
    expect(parseFridgeIngredients('riz,,riz, ')).toEqual(['riz'])
  })
})

describe('getUniqueIngredients', () => {
  it('déduplique sur la forme normalisée en gardant le libellé', () => {
    expect(getUniqueIngredients(['Tomates', 'tomates', 'Oignon'])).toEqual([
      'tomates',
      'Oignon',
    ])
  })
})

describe('ingredientMatches', () => {
  it('rapproche via les synonymes de famille (mozzarella ~ fromage)', () => {
    expect(ingredientMatches('mozzarella râpée', ['fromage'])).toBe(true)
  })

  it('gère pluriel et accents', () => {
    expect(ingredientMatches('2 Œufs', ['oeuf'])).toBe(true)
  })

  it('ne matche pas un ingrédient absent', () => {
    expect(ingredientMatches('saucisses de Toulouse', ['chocolat'])).toBe(false)
  })
})

describe('aliment principal', () => {
  const lemonade = ['6 citrons', '200 g de fraises', '800 ml d’eau', '250 g de lait concentré sucré', 'Glaçons']
  const pie = ['2 pâte feuilletée pur beurre', '1 oignon', '20 g de beurre', '1 œuf battu pour la dorure', 'Sel et poivre']
  const fridge = parseFridgeIngredients('œufs, oignon, lait, beurre, sel')

  it('« lait » ne donne pas le lait concentré de la citronade', () => {
    expect(analyzeRecipe(makeRecipe(lemonade), fridge).matchedIngredients).toEqual([])
  })

  it('« beurre » ne donne pas la pâte feuilletée pur beurre de la tourte', () => {
    const { matchedIngredients, missingIngredients } = analyzeRecipe(makeRecipe(pie), fridge)
    expect(matchedIngredients).toEqual(['1 oignon', '20 g de beurre', '1 œuf battu pour la dorure'])
    expect(missingIngredients).toEqual(['2 pâte feuilletée pur beurre'])
  })

  // Chaque produit composé, et les noms plus courts qui ne le donnent pas.
  it.each([
    ['lait concentré', 'lait'], ['lait de coco', 'lait'], ['lait de coco', 'noix de coco'], ['lait en poudre', 'lait'],
    ['pâte feuilletée', 'pâtes'], ['pâte à tarte', 'pâtes'], ['pâté de campagne', 'pâtes'], ['crème de marrons', 'crème'],
    ['crème de marrons', 'marrons'], ['beurre de cacahuète', 'beurre'], ['beurre de cacahuètes', 'cacahuètes'],
    ['vinaigre de cidre', 'cidre'], ['vinaigre de cidre', 'vinaigre'], ['vinaigre de cidre', 'vinaigre balsamique'],
    ['sucre glace', 'sucre'], ['sucre', 'sucre glace'], ['sucre glace', 'glace'], ['farine de sarrasin', 'farine'],
    ['huile de sésame', 'huile d’olive'], ['tomates séchées', 'tomates'], ['graisse de canard', 'canard'],
    ['fond de veau', 'veau'], ['biscuits au beurre', 'beurre'], ['yaourt au citron', 'citron'], ['chocolat au lait', 'lait'],
    ['fromage de chèvre', 'mozzarella'], ['sel, poivre, paprika', 'sel'],
  ])('%s ne vient pas de %s', (ingredient, available) => {
    expect(ingredientMatches(ingredient, [available])).toBe(false)
  })

  it.each([
    'lait concentré', 'lait de coco', 'pâte feuilletée', 'crème de marrons', 'beurre de cacahuète', 'vinaigre de cidre', 'sucre glace',
  ])('%s se reconnaît lui-même, au pluriel et sans accents', (product) => {
    const plain = normalizeText(product)
    expect(ingredientMatches(`200 g de ${product}`, [plain])).toBe(true)
    expect(ingredientMatches(plain, [plain.split(' ').map((word) => (/^\w{3,}[^s]$/.test(word) ? `${word}s` : word)).join(' ')])).toBe(true)
  })

  it.each([
    ['30 ml de lait demi-écrémé', 'lait'], ['50 g d’oignon rouge', 'oignon'], ['2 oignons', 'Oignon'], ['3 œufs', 'oeuf'],
    ['1 œuf', 'Œufs'], ['25 cl crème fraiche', 'crème'], ['25 cl de crème liquide', 'creme fraîche'], ['beurre demi-sel', 'beurre'],
    ['Un peu de beurre pour la plaque', 'beurre'], ['2 belles tomates', 'tomate'], ['200 g d’allumettes de bacon', 'bacon'],
    ['1 bâton de cannelle', 'cannelle'], ['400 g de filet de poulet', 'poulet'], ['graines de sésame', 'sésame'],
    ['10 g d’huile d’olive', 'huile'], ['3 cuillères à soupe d’huile', 'huile d’olive'], ['huile d’olive', 'huile neutre'],
    ['bouillon de volaille', 'bouillon de poule'], ['vinaigre', 'vinaigre de cidre'], ['fromage de chèvre', 'chèvre'],
    ['fromage de chèvre', 'fromage'], ['viande de bœuf', 'bœuf'], ['pâte à tartiner', 'pâte à tartiner'], ['Pâtes', 'pates'],
    ['beurre ou margarine', 'margarine'], ['4 pommes de terre', 'pomme de terre'], ['180 g de thon au naturel', 'thon'],
    ['quelques gouttes de citron', 'citrons'], ['1 conserve de haricot rouge', 'haricots rouges'],
  ])('%s vient de %s', (ingredient, available) => {
    expect(ingredientMatches(ingredient, [available])).toBe(true)
  })
})

describe('recipeUsesIngredient', () => {
  it('détecte l’usage d’un ingrédient', () => {
    const recipe = makeRecipe(['2 courgettes', '150 g truite fumée'])
    expect(recipeUsesIngredient(recipe, 'courgette')).toBe(true)
    expect(recipeUsesIngredient(recipe, 'poulet')).toBe(false)
  })

  it('renvoie false pour une saisie vide', () => {
    expect(recipeUsesIngredient(makeRecipe(['riz']), '   ')).toBe(false)
  })
})

describe('analyzeRecipe', () => {
  it('calcule présents, manquants et score', () => {
    const recipe = makeRecipe(['tomates', 'oignon', 'riz', 'poulet'])
    const result = analyzeRecipe(recipe, ['tomates', 'oignon'])

    expect(result.matchedIngredients).toEqual(['tomates', 'oignon'])
    expect(result.missingCount).toBe(2)
    expect(result.score).toBe(50)
  })

  it('score 0 sans ingrédients', () => {
    expect(analyzeRecipe(makeRecipe([]), ['riz']).score).toBe(0)
  })
})
