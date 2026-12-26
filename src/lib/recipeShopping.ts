import type { Recipe } from '../types/recipe'
import { isTapWater } from './foodWords'
import { scaleIngredientText } from './ingredientScaling'

/** Pur et testé : ce qu'il faut acheter pour une recette prévue au planning. */

const BAKED = new Set<Recipe['category']>(['Sucré', 'Petit-déjeuner'])

/**
 * Portions à préparer pour une fois : le nombre de personnes à table. Un gâteau
 * de 8 parts reste entier à 4 : personne ne fait un demi-gâteau.
 */
export function servingsForPlan(recipe: Pick<Recipe, 'servings' | 'category'>, table: number | null) {
  const base = Math.max(1, recipe.servings)
  if (table === null) return base
  return BAKED.has(recipe.category) ? Math.max(base, table) : table
}

export type RecipeLine = {
  id: number
  text: string
  checked: boolean
  /** Ajoutée par l'autre personne d'une liste partagée : on n'y touche pas. */
  isOther?: boolean
}

const MAX_SERVINGS = 240
const clean = (text: string) => text.trim().toLowerCase()

/** Nombre de portions écrit sur une ligne de la liste, `Infinity` sans quantité (« sel »), sinon `null`. */
function servingsOnLine(ingredient: string, base: number, line: string, expected: number): number | null {
  const at = (servings: number) => clean(scaleIngredientText(ingredient, base, servings))
  const wanted = clean(line)
  if (at(expected) === wanted) return at(expected) === at(expected * 2) ? Infinity : expected
  for (let servings = 1; servings <= MAX_SERVINGS; servings += 1) {
    if (at(servings) === wanted) return servings
  }
  return null
}

/**
 * Met la liste au bon compte pour `wanted` portions. Ce qui est coché est déjà
 * acheté : seule la différence est ajoutée. Une ligne pas encore cochée est
 * remplacée par la bonne quantité.
 */
export function reconcileRecipeLines(
  recipe: Pick<Recipe, 'ingredients' | 'servings'>,
  wanted: number,
  lines: RecipeLine[],
): { add: string[]; remove: number[] } {
  const base = Math.max(1, recipe.servings)
  // « 1 œuf » pour la pâte et « 1 œuf » pour la crème : deux œufs.
  const groups = new Map<string, { text: string; count: number }>()
  for (const ingredient of recipe.ingredients.map((item) => item.trim())) {
    if (!ingredient || isTapWater(ingredient)) continue
    const known = groups.get(clean(ingredient))
    groups.set(clean(ingredient), { text: ingredient, count: (known?.count ?? 0) + 1 })
  }

  const free = new Set(lines)
  const kept = new Set<RecipeLine>()
  const outdated = new Set<RecipeLine>()
  const add: string[] = []

  for (const { text, count } of groups.values()) {
    const target = wanted * count
    const found = [...free].flatMap((line) => {
      const servings = servingsOnLine(text, base, line.text, target)
      return servings === null ? [] : [{ line, servings }]
    })
    const bought = found
      .filter(({ line }) => line.checked || line.isOther)
      .sort((a, b) => Math.abs(a.servings - target) - Math.abs(b.servings - target))

    let missing = target
    for (const { line, servings } of bought) {
      if (missing <= 0) break
      free.delete(line)
      missing -= servings
    }

    const pending = found.filter(({ line }) => !line.checked && !line.isOther)
    for (const { line } of pending) outdated.add(line)
    if (missing <= 0) continue

    const wantedText = scaleIngredientText(text, base, missing)
    const right = pending.find(({ line }) => clean(line.text) === clean(wantedText))
    if (right) {
      kept.add(right.line)
      free.delete(right.line)
    } else add.push(wantedText)
  }

  return { add, remove: [...outdated].filter((line) => !kept.has(line)).map((line) => line.id) }
}
