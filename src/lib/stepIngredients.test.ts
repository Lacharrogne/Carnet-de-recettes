import { describe, expect, it } from 'vitest'
import { getIngredientKeyword, getStepIngredientIndexes } from './stepIngredients'

describe('getIngredientKeyword', () => {
  it('extrait le mot principal', () => {
    expect(getIngredientKeyword('200 g de farine T55')).toBe('farine')
    expect(getIngredientKeyword('3 œufs')).toBe('oeuf')
    expect(getIngredientKeyword('1 c. à soupe d’huile d’olive')).toBe('huile')
    expect(getIngredientKeyword('2 gousses d’ail')).toBe('ail')
    expect(getIngredientKeyword('1 gros oignon émincé')).toBe('oignon')
    expect(getIngredientKeyword('Sel')).toBe('sel')
  })
})

describe('getStepIngredientIndexes', () => {
  const ingredients = ['200 g de farine', '3 œufs', '50 cl de lait', '1 oignon', 'Sel, poivre', '20 cl de crème fraîche']

  it('retrouve les ingrédients cités, au singulier comme au pluriel', () => {
    expect(getStepIngredientIndexes('Mélangez la farine et les œufs, puis versez le lait.', ingredients)).toEqual([0, 1, 2])
    expect(getStepIngredientIndexes("Faites revenir l'oignon, salez avec une pincée de sel.", ingredients)).toEqual([3, 4])
    expect(getStepIngredientIndexes('Ajoutez la crème.', ingredients)).toEqual([5])
  })

  it('ne signale rien quand aucun ingrédient n’est cité', () => {
    expect(getStepIngredientIndexes('Préchauffez le four à 180 °C.', ingredients)).toEqual([])
  })

  it('ne confond pas un mot qui contient le nom', () => {
    expect(getStepIngredientIndexes('Laissez reposer la pâte.', ['1 pomme'])).toEqual([])
    expect(getStepIngredientIndexes('Coupez les pommes de terre.', ['1 kg de pommes de terre'])).toEqual([0])
  })
})
