import { describe, expect, it } from 'vitest'
import { parseDuration, parseRecipeText } from './recipeTextImport'

describe('parseDuration', () => {
  it('lit heures et minutes', () => {
    expect(parseDuration('1 h 30')).toBe(90)
    expect(parseDuration('1h30')).toBe(90)
    expect(parseDuration('45 min')).toBe(45)
    expect(parseDuration('20 minutes')).toBe(20)
    expect(parseDuration('2 heures')).toBe(120)
  })
})

describe('parseRecipeText', () => {
  it('lit une recette classique avec sections', () => {
    const text = `Gratin dauphinois
Le vrai, sans fromage, comme chez ma grand-mère.
Pour 6 personnes
Préparation : 20 min
Cuisson : 1 h 15

Ingrédients
- 1,5 kg de pommes de terre
- 50 cl de crème fraîche
• 2 gousses d'ail
* Sel, poivre

Préparation
1. Préchauffez le four à 160 °C.
2) Épluchez et coupez les pommes de terre en fines rondelles.
Étape 3 : Frottez le plat avec l'ail, disposez les pommes de terre, couvrez de crème.
`
    expect(parseRecipeText(text)).toEqual({
      title: 'Gratin dauphinois',
      description: 'Le vrai, sans fromage, comme chez ma grand-mère.',
      ingredients: ['1,5 kg de pommes de terre', '50 cl de crème fraîche', "2 gousses d'ail", 'Sel, poivre'],
      steps: [
        'Préchauffez le four à 160 °C.',
        'Épluchez et coupez les pommes de terre en fines rondelles.',
        "Frottez le plat avec l'ail, disposez les pommes de terre, couvrez de crème.",
      ],
      prepTime: 20,
      cookTime: 75,
      servings: 6,
      imageUrl: null,
      sourceUrl: '',
    })
  })

  it('devine ingrédients et étapes sans titres de section', () => {
    const result = parseRecipeText(`Pâtes au pesto
200 g de pâtes
2 c. à soupe de pesto
- parmesan
1. Faites cuire les pâtes dans une grande casserole d'eau bouillante salée.
2. Égouttez et mélangez avec le pesto, servez avec du parmesan râpé.`)
    expect(result?.ingredients).toEqual(['200 g de pâtes', '2 c. à soupe de pesto', 'parmesan'])
    expect(result?.steps).toHaveLength(2)
    expect(result?.title).toBe('Pâtes au pesto')
  })

  it('accepte « Étapes » et « Ingrédients : » avec deux-points', () => {
    const result = parseRecipeText(`## Cookies
Ingrédients :
120 g de beurre
Étapes :
Mélangez tout.
Enfournez 10 min à 180 °C.`)
    expect(result?.ingredients).toEqual(['120 g de beurre'])
    expect(result?.steps).toEqual(['Mélangez tout.', 'Enfournez 10 min à 180 °C.'])
  })

  it('refuse un texte qui n’est pas une recette', () => {
    expect(parseRecipeText('Bonjour')).toBeNull()
    expect(parseRecipeText('Liste\nRien à voir ici\nVraiment rien')).toBeNull()
  })
})
