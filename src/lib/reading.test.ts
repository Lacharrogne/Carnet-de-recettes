import { describe, expect, it } from 'vitest'

import { parseRecipeText } from './recipeTextImport'
import { getStepIngredientIndexes } from './stepIngredients'

describe('recette collée : cas tordus', () => {
  it('lit la durée sur la ligne suivante, sans la prendre pour une étape', () => {
    const recipe = parseRecipeText(
      'Tarte aux pommes\nTemps total : 1 h 15\nPréparation :\n30 min\nRepos :\n-\nCuisson :\n45 min\nPour 6 personnes\nIngrédients\nPour la pâte :\n250 g de farine\n1.5 l de lait\n2 à 3 pommes\nPréparation (2 étapes)\n1 - Étaler la pâte.\n2. Cuire 45 min.',
    )
    expect(recipe).toMatchObject({
      title: 'Tarte aux pommes', prepTime: 30, cookTime: 45, servings: 6,
      ingredients: ['250 g de farine', '1.5 l de lait', '2 à 3 pommes'],
      steps: ['Étaler la pâte.', 'Cuire 45 min.'],
    })
  })

  it('lit les durées écrites à l’envers ou après un titre', () => {
    expect(parseRecipeText('Soupe\n15 min de préparation, 1h30 de cuisson\nIngrédients\n2 poireaux')).toMatchObject({ prepTime: 15, cookTime: 90 })
    expect(parseRecipeText('Soupe\nIngrédients\n2 poireaux\nPréparation\nCouper.\nTemps de cuisson : 20 minutes')).toMatchObject({ cookTime: 20 })
  })
})

describe('ingrédients cités dans une étape', () => {
  const cited = (step: string, ...ingredients: string[]) =>
    getStepIngredientIndexes(step, ingredients).map((index) => ingredients[index])

  it('ne confond pas les aliments', () => {
    const list = ['4 pommes de terre', '2 pommes', '25 cl de lait de coco', '10 cl de lait', '2 gousses d’ail', 'bouillon de volaille', 'crème']
    expect(cited('Éplucher les pommes de terre et l’ail.', ...list)).toEqual(['4 pommes de terre', '2 gousses d’ail'])
    expect(cited('Verser le lait de coco.', ...list)).toEqual(['25 cl de lait de coco'])
    expect(cited('Verser le bouillon, la crème puis les pommes', ...list)).toEqual(['2 pommes', 'bouillon de volaille', 'crème'])
  })
})
