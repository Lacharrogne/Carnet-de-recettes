import { describe, expect, it } from 'vitest'

import type { Recipe } from '../types/recipe'
import { filterCatalog, readCatalogFilters, showsResults, writeCatalogFilters } from './catalogFilters'
import { getRecipeDiets } from './dietFilters'
import { foodTokens, isBasicIngredient, isTapWater, mainFood } from './foodWords'
import { analyzeRecipe, ingredientMatches } from './fridgeMatching'
import { scaleIngredientText } from './ingredientScaling'
import { searchRecipes } from './recipeFilter'
import { getRecipeNutrition } from './recipeNutrition'
import { findSimilarRecipes } from './recommendations'
import { buildShoppingLines, parseQuantityInfo, splitShoppingInput } from './shoppingAggregation'
import { getStepTimers } from './stepTimers'
import { generateWeeklyPlan } from './weeklyPlanGenerator'
import { DAYS, getAllPlannedRecipeIds } from './weeklyPlanner'

let nextId = 0
const recipe = (title: string, ingredients: string[] = ['1 carotte'], values: Partial<Recipe> = {}) =>
  ({
    id: (nextId += 1), userId: null, title, description: '', category: 'Plat', tags: [], ingredients, steps: [],
    prepTime: 10, cookTime: 10, servings: 4, difficulty: 'Facile', image: '', imageUrl: null, relatedRecipeIds: [],
    status: 'published', ...values,
  }) as Recipe

describe('lire un ingrédient', () => {
  it.each([
    ['1 c. à café de moutarde', 'moutarde'],
    ['400 g de blanc de poulet rôti', 'poulet'],
    ['2 gousses d’ail', 'ail'],
    ['200 g de fraises', 'fraise'],
    ['25 cl de lait de coco', 'lait_coco'],
    ['4 pommes de terre', 'pomme_terre'],
    ['1 cube de bouillon de volaille', 'bouillon'],
    ['3 cuillères à soupe d’huile d’olive', 'huile'],
    ['1 noix de beurre', 'beurre'],
    ['5 noix', 'noix'],
    ['30 g de noisettes', 'noisette'],
    ['1 petite conserve de maïs', 'mais'],
  ])('%s → %s', (ingredient, token) => expect(foodTokens(ingredient)[0]).toBe(token))

  it('sait ce qui est toujours à la maison', () => {
    expect(isBasicIngredient('Sel, poivre')).toBe(true)
    expect(isBasicIngredient('Glaçons')).toBe(true)
    expect(isBasicIngredient('beurre salé')).toBe(false)
    expect(isTapWater('1,5 litre d’eau')).toBe(true)
    expect(isTapWater('1 litre d’eau gazeuse')).toBe(false)
  })

  it('garde un nom lisible, avec ses accents', () => {
    expect(mainFood('20 cl de crème fraîche')?.label).toBe('crème')
    expect(mainFood('4 pommes de terre')?.label).toBe('pommes de terre')
    expect(mainFood('Sel')).toBeNull()
  })
})

describe('régimes', () => {
  const diets = (...ingredients: string[]) => {
    const known = getRecipeDiets(recipe('', ingredients))
    return (Object.keys(known) as (keyof typeof known)[]).filter((key) => known[key]).join(' ')
  }
  const all = 'vegetarian vegan glutenFree lactoseFree'

  it.each([
    'laitue', 'blettes', 'haricots beurre', 'lait de coco', 'beurre de cacahuète', 'farine de riz', 'galettes de riz',
    'crème de marrons', 'pâte de curry', 'farine de maïs', 'steak de soja', 'fromage végétal', 'noix', 'tomates cœur de bœuf',
    'vermicelles de riz', 'farine de blé noir', 'ail semoule', 'crème de coco', 'pois chiches', 'aubergine', 'chou-fleur',
  ])('%s convient à tous', (ingredient) => expect(diets(ingredient)).toBe(all))

  it.each([
    'poulet', 'magret', 'truite fumée', 'lardons', 'anchois', 'bouillon de volaille', 'allumettes de bacon', 'gélatine', 'sauce poisson', 'steaks hachés', 'nuoc-mâm',
  ])('%s n’est pas végétarien', (ingredient) => expect(diets(ingredient)).toBe('glutenFree lactoseFree'))

  it.each(['fromage de chèvre', 'gorgonzola', 'skyr', 'petits-suisses', 'noisette de beurre', 'ghee', 'crème liquide', 'lait demi-écrémé'])(
    '%s contient du lactose', (ingredient) => expect(diets(ingredient)).toBe('vegetarian glutenFree'),
  )

  it.each(['spaghetti', 'semoule', 'sauce soja', 'flocons d’avoine', '4 tortillas', '150 g de farine', 'pâte filo', 'farine complète', 'chapelure', 'nouilles'])(
    '%s contient du gluten', (ingredient) => expect(diets(ingredient)).toBe('vegetarian vegan lactoseFree'),
  )

  it('sait lire « sans », les œufs et une recette vide', () => {
    expect(diets('pâtes sans gluten')).toBe(all)
    expect(diets('lait sans lactose')).toBe('vegetarian glutenFree lactoseFree')
    expect(diets('2 œufs', 'miel')).toBe('vegetarian glutenFree lactoseFree')
    expect(diets()).toBe('')
  })
})

describe('recherche', () => {
  const quiche = recipe('Quiche truite courgette', ['25 cl de crème fraîche', '2 œufs'])
  const tourte = recipe('Tourte poulet poireaux', ['400 g de poireaux', 'champignons de Paris', 'bouillon de volaille'])
  const salade = recipe('Salade', ['1 laitue', '2 concombres'])
  const buche = recipe('Bûche de Noël', ['200 g de chocolat'], { category: 'Sucré' })
  const all = [quiche, tourte, salade, buche]

  it.each([
    ['creme fraiche', quiche],
    ['OEUF', quiche],
    ['courgette quiche', quiche],
    ['poulet champignon', tourte],
    ['concombre', salade],
    ['noel', buche],
    ['choco', buche],
    ['dessert', buche],
  ])('« %s »', (search, expected) => expect(searchRecipes(all, search)).toEqual([expected]))

  it('ne trouve pas un mot caché dans un autre', () => {
    const lait = recipe('Flan', ['50 cl de lait', '1 gousse d’ail', '3 poires'])
    for (const search of ['lait', 'ail', 'poire']) expect(searchRecipes([...all, lait], search)).toEqual([lait])
  })

  it('trouve aussi un régime', () => {
    expect(searchRecipes(all, 'végétarienne')).toEqual([quiche, salade, buche])
    expect(searchRecipes(all, 'sans lactose')).toEqual([tourte, salade, buche])
  })
})

describe('filtres de la page Recettes', () => {
  const none = readCatalogFilters(new URLSearchParams())
  const list = [
    recipe('Tarte', ['farine'], { category: 'Sucré', prepTime: 0, cookTime: 0 }),
    recipe('Éclair', ['farine'], { category: 'Sucré', difficulty: 'Difficile', tags: ['Fête'] }),
    recipe('Curry', ['tofu'], { prepTime: 60, cookTime: 30, difficulty: 'Moyen' }),
    recipe('Limonade', ['citron'], { category: 'Boisson' }),
  ]
  const titles = (change: Partial<typeof none>) =>
    filterCatalog(list, { ...none, ...change }, new Map()).map(({ title }) => title)

  it('relit dans l’adresse ce qui y a été écrit', () => {
    const filters = {
      search: 'gâteau, noix', category: 'Petit-déjeuner', sort: 'protein', difficulty: 'Facile', maxTime: 30,
      tags: ['Été', 'Week-end'], diets: ['vegan', 'glutenFree'], all: true,
    } as const
    const params = new URLSearchParams(writeCatalogFilters({ ...filters, tags: [...filters.tags], diets: [...filters.diets] }))
    expect(readCatalogFilters(new URLSearchParams(params.toString()))).toEqual(filters)
    expect(readCatalogFilters(new URLSearchParams('temps=7&niveau=x&tri=x&category=x&regimes=x'))).toEqual(none)
  })

  it('montre des recettes dès un tri choisi (lien du sport)', () => {
    expect(showsResults(none)).toBe(false)
    expect(showsResults(readCatalogFilters(new URLSearchParams('tri=proteines&source=sport')))).toBe(true)
  })

  it('filtre et trie', () => {
    expect(titles({})).toEqual(['Curry', 'Éclair', 'Limonade', 'Tarte'])
    expect(titles({ sort: 'recent' })).toEqual(['Limonade', 'Curry', 'Éclair', 'Tarte'])
    expect(titles({ sort: 'time' }).at(-1)).toBe('Tarte')
    expect(titles({ sort: 'difficulty' })).toEqual(['Limonade', 'Tarte', 'Curry', 'Éclair'])
    // Durée non renseignée : jamais « rapide ».
    expect(titles({ maxTime: 30 })).toEqual(['Éclair', 'Limonade'])
    expect(titles({ maxTime: 90 })).toContain('Curry')
    expect(titles({ tags: ['Fête'] })).toEqual(['Éclair'])
    expect(titles({ diets: ['glutenFree'], category: 'Plat' })).toEqual(['Curry'])
    // Un plat sans viande entre dans « Vegan & Végétarien », pas une boisson.
    expect(titles({ category: 'Végétarien' })).toEqual(['Curry', 'Éclair', 'Tarte'])
  })
})

describe('frigo', () => {
  it.each([
    ['bouillon de volaille', 'ail'], ['1 laitue', 'lait'], ['3 poireaux', 'eau'], ['vinaigre', 'vin'], ['4 pommes de terre', 'pommes'],
    ['pâte brisée', 'pâtes'], ['patates douces', 'pommes de terre'], ['lait de coco', 'lait'], ['huile d’olive', 'olives'], ['mozzarella', 'parmesan'],
  ])('%s ne vient pas de %s', (ingredient, fridge) => expect(ingredientMatches(ingredient, [fridge])).toBe(false))

  it.each([
    ['fromage râpé', 'emmental'], ['mozzarella râpée', 'fromage'], ['2 Œufs', 'oeuf'], ['spaghetti', 'pâtes'], ['Skyr ou fromage blanc', 'fromage blanc'],
    ['1 sucrine ou salade de votre choix', 'salade'], ['400 g de filet de poulet', 'poulet'],
  ])('%s vient de %s', (ingredient, fridge) => expect(ingredientMatches(ingredient, [fridge])).toBe(true))

  it('ne réclame ni sel, ni poivre, ni eau', () => {
    const result = analyzeRecipe(recipe('', ['2 œufs', 'Sel', 'Poivre', '1 l d’eau']), ['oeufs'])
    expect(result).toMatchObject({ missingCount: 0, score: 100 })
  })
})

describe('quantités', () => {
  it.each([
    ['1 1/2 citron', 1.5, 'piece'], ['½ concombre', 0.5, 'piece'], ['1 ½ l de lait', 1500, 'ml'], ['2 à 3 oignons', 3, 'piece'],
    ['1 c. à soupe de miel', 1, 'cuillere-a-soupe'], ['3 cuillères à soupe d’huile', 3, 'cuillere-a-soupe'], ['2 càc de sel', 2, 'cuillere-a-cafe'],
    ['80 de beurre', 80, 'g'], ['2 dl de crème', 200, 'ml'], ['Farine : 200 g', 200, 'g'], ['environ 300g de riz', 300, 'g'], ['150gr de thon', 150, 'g'],
  ])('%s', (text, baseValue, baseUnit) => expect(parseQuantityInfo(text, '')).toMatchObject({ baseValue, baseUnit }))

  it('change les portions sans abîmer le texte', () => {
    expect(scaleIngredientText('80 de beurre', 4, 8)).toBe('160 de beurre')
    expect(scaleIngredientText('1 1/2 citron', 2, 4)).toBe('3 citrons')
    expect(scaleIngredientText('1/2 concombre', 4, 4)).toBe('1/2 concombre')
    expect(scaleIngredientText('1/2 concombre', 4, 6)).toBe('3/4 concombre')
    expect(scaleIngredientText('200 g de riz', 3, 2)).toBe('133 g de riz')
  })

  it('estime un gâteau à une valeur plausible', () => {
    const cake = recipe('', ['150g farine', '100 g sucre', '3 œufs', '10 cl lait', '3 cuillères à soupe d’huile', '2 cuillères à café de levure', 'sel', '80 de beurre'])
    const { perServing, coverage } = getRecipeNutrition(cake)
    expect(perServing.kcal).toBeGreaterThan(450)
    expect(perServing.kcal).toBeLessThan(650)
    expect(coverage).toBe(1)
  })

  it('n’invente pas de minuteur en double', () => {
    expect(getStepTimers('Cuire 1 h 30 min')).toEqual([{ label: '1 h 30 min', seconds: 5400 }])
    expect(getStepTimers('Laisser 1 heure 30 puis 2 h').map(({ seconds }) => seconds)).toEqual([5400, 7200])
  })
})

describe('liste de courses', () => {
  const lines = (...texts: string[]) =>
    buildShoppingLines(
      texts.map((text, id) => ({ id, userId: '', recipeId: null, text, checked: false, createdAt: '' })),
    )
  const aisle = (text: string) => lines(text)[0].category

  it.each([
    ['bouillon de volaille', 'Épicerie salée'], ['menthe', 'Fruits et légumes'], ['gigot d’agneau', 'Viandes et poissons'], ['3 poireaux', 'Fruits et légumes'],
    ['lait de coco', 'Épicerie salée'], ['pain', 'Boulangerie'], ['papier toilette', 'Maison et hygiène'], ['petits pois surgelés', 'Surgelés'],
    ['jus d’orange', 'Boissons'], ['1 c. à soupe de jus de citron', 'Fruits et légumes'], ['emmental', 'Crèmerie'], ['spaghetti', 'Épicerie salée'], ['1 c. à café de thym', 'Épicerie salée'],
    ['beurre de cacahuète', 'Épicerie salée'], ['sucre vanillé', 'Épicerie sucrée'], ['steaks hachés', 'Viandes et poissons'], ['truc', 'Autres'],
  ])('%s → %s', (text, category) => expect(aisle(text)).toBe(category))

  it('sépare les articles tapés d’un coup', () => {
    expect(splitShoppingInput('6 œufs, 500 g pâtes,lait ; 1,5 l de jus\nthon (en boîte, au naturel),')).toEqual([
      '6 œufs', '500 g pâtes', 'lait', '1,5 l de jus', 'thon (en boîte, au naturel)',
    ])
    expect(splitShoppingInput(' , ')).toEqual([])
  })

  it('garde les accents et additionne', () => {
    expect(lines('crème fraîche')[0].displayText).toBe('Crème fraîche')
    expect(lines('1 oignon', '2 oignons')[0].displayText).toBe('3 oignons')
    expect(lines('800 g de farine', '1 kg de farine')[0].displayText).toBe('1,8 kg de farine')
    expect(lines('10 g d’huile d’olive', '20 g huile d’olive')[0].displayText).toBe('30 g d’huile d’olive')
    expect(lines('Sel', 'sel')[0].displayText).toBe('Sel ×2')
  })
})

describe('semaine générée et recettes proches', () => {
  const pool = [
    ...['A', 'B', 'C', 'D'].map((title) => recipe(title, ['poulet'])),
    recipe('Dahl', ['lentilles']),
    recipe('Gâteau', ['farine'], { category: 'Sucré' }),
  ]

  it('ne met jamais de viande dans une semaine vegan', () => {
    const planner = generateWeeklyPlan(pool, { diets: ['vegan'] })
    const planned = getAllPlannedRecipeIds(planner)
    expect(new Set(planned)).toEqual(new Set([String(pool[4].id), String(pool[5].id)]))
    expect(getAllPlannedRecipeIds(generateWeeklyPlan(pool.slice(0, 4), { diets: ['vegan'] }))).toEqual([])
  })

  it('ne sert pas deux fois la même recette dans la journée, ni le même gâteau toute la semaine', () => {
    const planner = generateWeeklyPlan(pool)
    for (const { key } of DAYS) {
      const day = Object.values(planner[key]).filter(Boolean)
      expect(new Set(day).size).toBe(day.length)
      expect(planner[key].lunch && planner[key].dinner).toBeTruthy()
    }
    expect(getAllPlannedRecipeIds(planner).filter((id) => id === String(pool[5].id))).toHaveLength(2)
  })

  it('rapproche par ingrédient avant la catégorie', () => {
    const source = recipe('Quiche', ['3 courgettes', 'truite'], { tags: ['Salé'] })
    const close = recipe('Gratin', ['courgettes'], { category: 'Entrée' })
    const same = recipe('Rôti', ['boeuf'])
    const far = recipe('Sirop', ['menthe'], { category: 'Boisson', tags: ['Salé'] })
    expect(findSimilarRecipes(source, [far, same, close, source])).toEqual([close, same])
  })
})
