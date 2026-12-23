import type { Recipe, RecipeCategory } from '../types/recipe'

export type RecipeSort = 'recent' | 'name' | 'time' | 'difficulty'

const DIFFICULTY_ORDER = { Facile: 1, Moyen: 2, Difficile: 3 }

/** Titre, description, catégorie, étiquettes et ingrédients, sans tenir compte des majuscules. */
export function matchesRecipeSearch(recipe: Recipe, search: string): boolean {
  const wanted = search.toLowerCase().trim()

  return [
    recipe.title,
    recipe.description,
    recipe.category,
    ...recipe.tags,
    ...recipe.ingredients,
  ].some((text) => text.toLowerCase().includes(wanted))
}

/** Recherche, catégorie et tri de « Mes recettes » et de « Mes favoris ». */
export function filterAndSortRecipes(
  recipes: Recipe[],
  {
    search,
    category,
    sort,
  }: { search: string; category: RecipeCategory | ''; sort: RecipeSort },
): Recipe[] {
  const result = recipes.filter(
    (recipe) =>
      (!category || recipe.category === category) &&
      matchesRecipeSearch(recipe, search),
  )

  if (sort === 'recent') result.sort((a, b) => b.id - a.id)
  if (sort === 'name') result.sort((a, b) => a.title.localeCompare(b.title))
  if (sort === 'time') {
    result.sort((a, b) => a.prepTime + a.cookTime - (b.prepTime + b.cookTime))
  }
  if (sort === 'difficulty') {
    result.sort(
      (a, b) => DIFFICULTY_ORDER[a.difficulty] - DIFFICULTY_ORDER[b.difficulty],
    )
  }

  return result
}
