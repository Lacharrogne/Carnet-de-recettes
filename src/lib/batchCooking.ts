import type { Recipe } from '../types/recipe'
import { mainFood } from './foodWords'

/**
 * Repère les recettes planifiées qui partagent des ingrédients marquants, pour
 * suggérer de les préparer ensemble (batch cooking) et gagner du temps /
 * limiter le gaspillage.
 */

// Ingrédients trop banals pour signaler un vrai partage (présents partout).
const TOO_COMMON = new Set(['huile', 'sucre', 'farine', 'beurre', 'ail', 'moutarde', 'vinaigre', 'levure', 'levure_chimique'])

/** Aliment → nom à afficher. */
export function distinctiveFoods(recipe: Recipe): Map<string, string> {
  const foods = new Map<string, string>()
  for (const ingredient of recipe.ingredients) {
    const food = mainFood(ingredient)
    if (food && !TOO_COMMON.has(food.token)) foods.set(food.token, food.label)
  }
  return foods
}

export type BatchGroup = {
  recipes: Recipe[]
  shared: string[]
}

/**
 * Renvoie les paires de recettes qui partagent au moins 2 ingrédients
 * marquants, triées par nombre d'ingrédients communs (les plus utiles d'abord).
 */
export function findBatchCookingGroups(recipes: Recipe[]): BatchGroup[] {
  const unique = Array.from(new Map(recipes.map((r) => [r.id, r])).values())
  const sets = unique.map((recipe) => ({ recipe, foods: distinctiveFoods(recipe) }))

  const groups: BatchGroup[] = []

  for (let i = 0; i < sets.length; i += 1) {
    for (let j = i + 1; j < sets.length; j += 1) {
      const shared: string[] = []
      for (const [token, label] of sets[i].foods) {
        if (sets[j].foods.has(token)) shared.push(label)
      }
      if (shared.length >= 2) {
        groups.push({
          recipes: [sets[i].recipe, sets[j].recipe],
          shared,
        })
      }
    }
  }

  return groups.sort((a, b) => b.shared.length - a.shared.length).slice(0, 4)
}
