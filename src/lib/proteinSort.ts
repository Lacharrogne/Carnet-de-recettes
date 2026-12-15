import type { Recipe } from '../types/recipe'
import { getRecipeNutrition } from './recipeNutrition'

/**
 * Tri « Riches en protéines » (utilisé notamment quand le Carnet de sport
 * renvoie ici après une grosse séance : `?tri=proteines&source=sport`).
 *
 * Les valeurs nutritionnelles sont estimées à partir des ingrédients reconnus :
 * une recette dont moins de la moitié des ingrédients est reconnue est
 * reléguée après les autres, pour ne pas mettre en avant un chiffre douteux.
 */
const MIN_RELIABLE_COVERAGE = 0.5

export type ProteinScore = { prot: number; reliable: boolean }

export function getProteinScore(recipe: Recipe): ProteinScore {
  const nutrition = getRecipeNutrition(recipe)
  return {
    prot: nutrition.perServing.prot,
    reliable: nutrition.coverage >= MIN_RELIABLE_COVERAGE,
  }
}

export function sortByProtein(
  recipes: Recipe[],
  score: (recipe: Recipe) => ProteinScore = getProteinScore,
): Recipe[] {
  const scored = recipes.map((recipe) => ({ recipe, ...score(recipe) }))
  scored.sort((a, b) => {
    if (a.reliable !== b.reliable) return a.reliable ? -1 : 1
    if (b.prot !== a.prot) return b.prot - a.prot
    return a.recipe.title.localeCompare(b.recipe.title)
  })
  return scored.map((entry) => entry.recipe)
}
