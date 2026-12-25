import { foodTokens, foodWords, genericFood, isBasicIngredient, normalizeFood } from './foodWords'
import type { Recipe } from '../types/recipe'

export type FridgeRecipeMatch = {
  recipe: Recipe
  matchedIngredients: string[]
  missingIngredients: string[]
  missingCount: number
  score: number
}

// Suggestions « anti-gaspi » proposées en accès rapide.
export const ANTI_WASTE_INGREDIENTS = [
  'Courgettes',
  'Tomates',
  'Œufs',
  'Crème',
  'Jambon',
  'Fromage',
  'Poulet',
  'Pommes de terre',
  'Carottes',
  'Riz',
]

/** Forme comparable d'un libellé, pour repérer les doublons de la saisie. */
export const normalizeText = normalizeFood

// Découpe la saisie libre du frigo en ingrédients distincts.
export function parseFridgeIngredients(value: string) {
  return Array.from(
    new Set(
      value
        .split(/[\n,;]+/)
        .map((ingredient) => ingredient.trim())
        .filter(Boolean),
    ),
  )
}

// Déduplique en conservant le libellé d'origine.
export function getUniqueIngredients(ingredients: string[]) {
  const uniqueIngredients = new Map<string, string>()

  ingredients.forEach((ingredient) => {
    const normalizedIngredient = foodWords(ingredient).join(' ')

    if (normalizedIngredient) {
      uniqueIngredients.set(normalizedIngredient, ingredient)
    }
  })

  return Array.from(uniqueIngredients.values())
}

/**
 * Vrai si l'ingrédient d'une recette correspond à l'un des disponibles. On
 * compare l'aliment principal ; une famille couvre ses membres et l'inverse
 * (« fromage » va avec « mozzarella »), mais pas un membre avec un autre.
 */
export function ingredientMatches(
  recipeIngredient: string,
  availableIngredients: string[],
) {
  const wanted = foodTokens(recipeIngredient)

  return availableIngredients.some((availableIngredient) => {
    const [available] = foodTokens(availableIngredient)
    if (!available) return false

    return wanted.some(
      (token) =>
        token === available ||
        genericFood(token) === available ||
        token === genericFood(available),
    )
  })
}

// Vrai si la recette emploie l'ingrédient donné.
export function recipeUsesIngredient(recipe: Recipe, ingredient: string) {
  if (!ingredient.trim()) {
    return false
  }

  return recipe.ingredients.some((recipeIngredient) =>
    ingredientMatches(recipeIngredient, [ingredient]),
  )
}

// Compare une recette aux ingrédients disponibles : présents, manquants
// et score de couverture (0-100).
export function analyzeRecipe(
  recipe: Recipe,
  availableIngredients: string[],
): FridgeRecipeMatch {
  // Sel, poivre et eau : on en a toujours, ils ne comptent ni pour ni contre.
  const recipeIngredients = recipe.ingredients.filter(
    (ingredient) => ingredient.trim() && !isBasicIngredient(ingredient),
  )

  const matchedIngredients = recipeIngredients.filter((ingredient) =>
    ingredientMatches(ingredient, availableIngredients),
  )

  const missingIngredients = recipeIngredients.filter(
    (ingredient) => !ingredientMatches(ingredient, availableIngredients),
  )

  const score =
    recipeIngredients.length > 0
      ? Math.round((matchedIngredients.length / recipeIngredients.length) * 100)
      : 0

  return {
    recipe,
    matchedIngredients,
    missingIngredients,
    missingCount: missingIngredients.length,
    score,
  }
}
