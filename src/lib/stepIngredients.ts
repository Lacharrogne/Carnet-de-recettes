import { foodTokens } from './foodWords'

/**
 * Mode cuisine : quels ingrédients sont cités dans l'étape en cours ?
 *
 * Repérage volontairement simple et prudent : on cherche l'aliment
 * principal (« farine » dans « 200 g de farine T55 ») dans le texte de l'étape,
 * singulier ou pluriel, sans accents, « pommes de terre » restant d'un bloc. Mieux vaut ne rien signaler
 * que signaler un ingrédient qui n'y est pas.
 */

/** Aliment principal d'un ingrédient (`pomme_terre`, `farine`…). */
export function getIngredientKeyword(ingredient: string): string | null {
  return foodTokens(ingredient)[0] ?? null
}

/** Indices des ingrédients cités dans le texte de l'étape. */
export function getStepIngredientIndexes(step: string, ingredients: string[]): number[] {
  const cited = new Set(step.split(/[,;.:()]|\s(?:et|ou|dans|avec|puis|sur)\s/i).flatMap(foodTokens))
  return ingredients.flatMap((ingredient, index) => {
    const keyword = getIngredientKeyword(ingredient)
    return keyword && cited.has(keyword) ? [index] : []
  })
}
