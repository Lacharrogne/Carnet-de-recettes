import { describe, expect, it } from 'vitest'

import { INGREDIENT_NUTRITION } from '../data/ingredientNutrition'
import type { Recipe } from '../types/recipe'
import { filterCatalog, readCatalogFilters } from './catalogFilters'
import { checkIngredient, checkRecipe, describeToCheck, getRecipeDiets, needsAllergyNotice } from './dietFilters'
import { generateWeeklyPlan, recipesToCheck } from './weeklyPlanGenerator'
import { getAllPlannedRecipeIds } from './weeklyPlanner'

const recipe = (id: number, title: string, ingredients: string[]) =>
  ({
    id, title, ingredients, userId: null, description: '', category: 'Plat', tags: [], steps: [], prepTime: 10, cookTime: 10,
    servings: 4, difficulty: 'Facile', image: '', imageUrl: null, relatedRecipeIds: [], status: 'published',
  }) as unknown as Recipe

/** La recette 13 du carnet, telle qu'elle est écrite. */
const lentils = recipe(13, 'Lentilles saucisses', [
  '4 saucisses de Toulouse', '1 oignon', '1 grosse carotte ou 2 petites', '250 g de lentilles', '1 cube de bouillon volaille',
  '100 g de lardon (facultatif)', "1,5 litre d'eau",
])
const safe = recipe(1, 'Poulet au riz', ['400 g de blanc de poulet', '200 g de riz', '2 c. à soupe d’huile d’olive', 'Sel et poivre'])
const flour = recipe(2, 'Gratin', ['50 g de farine', '20 cl de crème', '4 saucisses'])

describe('un ingrédient a trois états', () => {
  it.each([
    '1 oignon', '250 g de lentilles', '400 g de viande hachée', '1 grosse carotte ou 2 petites', 'riz basmati', 'thon au naturel',
    '1 œuf battu pour la dorure', 'paprika', 'levure de boulanger', 'sauce sans gluten sans lactose',
  ])('compatible : %s', (ingredient) => expect(checkIngredient(ingredient)).toMatchObject({ glutenFree: 'ok', lactoseFree: 'ok' }))

  it.each([
    ['150 g de farine', 'no', 'ok'],
    ['4 poissons panés', 'no', 'ok'],
    ['20 cl de crème liquide', 'ok', 'no'],
    ['1 pâte feuilletée pur beurre', 'no', 'no'],
    // Une certitude passe avant un doute.
    ['1 pizza au fromage', 'no', 'no'],
    ['1 pâte brisée', 'no', 'check'],
  ])('incompatible : %s', (ingredient, glutenFree, lactoseFree) =>
    expect(checkIngredient(ingredient)).toMatchObject({ glutenFree, lactoseFree }),
  )

  it.each([
    '4 saucisses de Toulouse', '1 cube de bouillon volaille', 'bouillon de légumes', '100 g de lardons', '2 tranches de jambon',
    '150 g de chorizo', 'allumettes de bacon', 'sauce tomate', 'sauce barbecue', 'mayonnaise', '1 sachet de soupe', 'plat préparé',
    '1 steak végétal', 'glace',
  ])('à vérifier, produit transformé : %s', (ingredient) =>
    expect(checkIngredient(ingredient)).toMatchObject({ glutenFree: 'check', lactoseFree: 'check' }),
  )

  it.each(['1 sachet de Zorglub', 'préparation carotte Zorglub', '2 boîtes', 'carottes façon Zorglub'])(
    'à vérifier, non reconnu : %s',
    (ingredient) =>
      expect(checkIngredient(ingredient)).toEqual({ vegetarian: 'check', vegan: 'check', glutenFree: 'check', lactoseFree: 'check' }),
  )

  it('ne doute que de ce qui est douteux', () => {
    expect(checkIngredient('1 c. à café de moutarde')).toMatchObject({ glutenFree: 'check', lactoseFree: 'ok', vegan: 'ok' })
    expect(checkIngredient('200 g de chocolat noir')).toMatchObject({ vegetarian: 'ok', vegan: 'check' })
    expect(checkIngredient('bouillon de légumes').vegetarian).toBe('ok')
    expect(checkIngredient('1 cube de bouillon').vegetarian).toBe('check')
    expect(checkIngredient('saucisses sans gluten')).toMatchObject({ glutenFree: 'ok', lactoseFree: 'check', vegetarian: 'no' })
  })

  it('reconnaît les aliments déjà connus du carnet', () => {
    const unknown = Object.keys(INGREDIENT_NUTRITION)
      .map((key) => key.replace(/_/g, ' '))
      .filter((name) => Object.values(checkIngredient(name)).every((status) => status === 'check'))
    // Trop vagues pour savoir : une sauce, un bouillon, un épi, un jus, des flocons.
    expect(unknown.sort()).toEqual(['bouillon', 'epi', 'flocon', 'jus', 'sauce'])
  })
})

describe('une recette « à vérifier »', () => {
  it('Lentilles saucisses : cite les saucisses et le bouillon', () => {
    const { status, toCheck } = checkRecipe(lentils, ['glutenFree', 'lactoseFree'])
    expect(status).toBe('check')
    expect(toCheck).toEqual(['4 saucisses de Toulouse', '1 cube de bouillon volaille', '100 g de lardon (facultatif)'])
    expect(describeToCheck(toCheck)).toContain('4 saucisses de Toulouse, 1 cube de bouillon volaille')
    expect(getRecipeDiets(lentils)).toMatchObject({ glutenFree: false, lactoseFree: false, vegetarian: false })
  })

  it('reste incompatible dès qu’un ingrédient l’est, et inconnue sans ingrédients', () => {
    expect(checkRecipe(flour, ['glutenFree'])).toEqual({ status: 'no', toCheck: [] })
    expect(checkRecipe(safe, ['glutenFree', 'lactoseFree']).status).toBe('ok')
    expect(checkRecipe(recipe(3, 'Vide', [' ']), ['vegan'])).toEqual({ status: 'check', toCheck: [] })
    expect(checkRecipe(lentils, []).status).toBe('ok')
  })

  it('sort dans un groupe séparé de la page Recettes', () => {
    const filters = readCatalogFilters(new URLSearchParams('regimes=glutenFree'))
    const found = filterCatalog([lentils, safe, flour], filters, new Map())
    expect(found.sure).toEqual([safe])
    expect(found.toCheck.map((item) => item.recipe)).toEqual([lentils])
  })

  it('n’est jamais placée au planning, mais citée', () => {
    const pool = [lentils, safe, flour]
    const planned = new Set(getAllPlannedRecipeIds(generateWeeklyPlan(pool, { diets: ['glutenFree'] })))
    expect([...planned]).toEqual(['1'])
    expect(recipesToCheck(pool, ['glutenFree']).map(({ recipe: { id } }) => id)).toEqual([13])
    expect(recipesToCheck(pool, [])).toEqual([])
  })

  it('avertit pour le gluten et le lactose', () => {
    expect(needsAllergyNotice(['vegan'])).toBe(false)
    expect(needsAllergyNotice(['vegan', 'lactoseFree'])).toBe(true)
  })
})
