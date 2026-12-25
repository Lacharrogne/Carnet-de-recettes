import { RECIPE_CATEGORIES } from '../data/recipeOptions'
import type { Recipe, RecipeCategory } from '../types/recipe'
import { getRecipeDiets } from './dietFilters'
import { foodWords, isLinkWord } from './foodWords'

export type RecipeSort = 'recent' | 'name' | 'time' | 'difficulty'

const DIFFICULTY_ORDER: Record<string, number> = { Facile: 1, Moyen: 2, Difficile: 3 }

/** « Desserts & goûters » doit se trouver en tapant « dessert ». */
const CATEGORY_NAMES = new Map(
  RECIPE_CATEGORIES.map(({ value, label }) => [value, value === 'Végétarien' ? 'végétarien' : `${value} ${label}`]),
)

function recipeWords(recipe: Recipe): Set<string> {
  const { vegetarian, vegan, glutenFree, lactoseFree } = getRecipeDiets(recipe)
  return new Set(
    [
      // « végétarien », « sans gluten »… se cherchent aussi.
      vegetarian ? 'végétarien végétarienne' : '',
      vegan ? 'vegan végétalien végétalienne' : '',
      glutenFree ? 'gluten' : '',
      lactoseFree ? 'lactose' : '',
      recipe.title,
      recipe.description,
      CATEGORY_NAMES.get(recipe.category) ?? recipe.category,
      ...recipe.tags,
      ...recipe.ingredients,
    ].flatMap(foodWords),
  )
}

/**
 * Recherche : tous les mots tapés doivent être là, dans n'importe quel ordre,
 * sans tenir compte des accents ni du pluriel. Un mot se cherche en entier
 * (« poire » ne donne pas les poireaux) ; s'il n'existe nulle part, il est
 * sans doute en train d'être tapé, et on cherche alors les mots qui
 * commencent ainsi (« choco »).
 */
export function searchRecipes(recipes: Recipe[], search: string): Recipe[] {
  const typed = foodWords(search)
  const meaningful = typed.filter((word) => !isLinkWord(word))
  const wanted = meaningful.length > 0 ? meaningful : typed
  if (wanted.length === 0) return recipes

  let found = recipes.map((recipe) => ({ recipe, words: recipeWords(recipe) }))
  const all = found
  for (const word of wanted) {
    const isWholeWord = all.some(({ words }) => words.has(word))
    found = found.filter(({ words }) =>
      isWholeWord ? words.has(word) : [...words].some((item) => item.startsWith(word)),
    )
  }
  return found.map(({ recipe }) => recipe)
}

/**
 * « Vegan & Végétarien » regroupe aussi les plats, entrées et desserts sans
 * viande ni poisson (pas les boissons, qui le sont toutes) : une recette n'a qu'une catégorie, et peu sont rangées là.
 */
export function matchesCategory(recipe: Recipe, category: RecipeCategory): boolean {
  if (recipe.category === category) return true
  return category === 'Végétarien' && recipe.category !== 'Boisson' && getRecipeDiets(recipe).vegetarian
}

export const totalTime = (recipe: Recipe) => recipe.prepTime + recipe.cookTime

/** Une durée à zéro n'a pas été renseignée : ce n'est pas une recette rapide. */
export function isWithinTime(recipe: Recipe, minutes: number): boolean {
  return totalTime(recipe) > 0 && totalTime(recipe) <= minutes
}

export const byName = (a: Recipe, b: Recipe) => a.title.localeCompare(b.title, 'fr', { sensitivity: 'base', numeric: true })

export function byTime(a: Recipe, b: Recipe): number {
  const [first, second] = [totalTime(a) || Number.MAX_SAFE_INTEGER, totalTime(b) || Number.MAX_SAFE_INTEGER]
  return first - second || byName(a, b)
}

export const byDifficulty = (a: Recipe, b: Recipe) =>
  (DIFFICULTY_ORDER[a.difficulty] ?? 99) - (DIFFICULTY_ORDER[b.difficulty] ?? 99) || byName(a, b)

/** Recherche, catégorie et tri de « Mes recettes » et de « Mes favoris ». */
export function filterAndSortRecipes(
  recipes: Recipe[],
  {
    search,
    category,
    sort,
  }: { search: string; category: RecipeCategory | ''; sort: RecipeSort },
): Recipe[] {
  const result = searchRecipes(recipes, search).filter(
    (recipe) => !category || matchesCategory(recipe, category),
  )

  if (sort === 'recent') result.sort((a, b) => b.id - a.id)
  if (sort === 'name') result.sort(byName)
  if (sort === 'time') result.sort(byTime)
  if (sort === 'difficulty') result.sort(byDifficulty)

  return result
}
