export type RecipeCategory =
  | 'Entrée'
  | 'Plat'
  | 'Boisson'
  | 'Sucré'
  | 'Petit-déjeuner'
  | 'Végétarien'

export type Difficulty = 'Facile' | 'Moyen' | 'Difficile'

/**
 * Qui voit la recette : son auteur, ses amis, ou tout le monde. En base, « amis »
 * est une recette privée avec une permission en plus : voir `lib/recipeStatus.ts`.
 */
export type RecipeStatus = 'draft' | 'friends' | 'published'

export type Recipe = {
  id: number
  userId: string | null
  title: string
  category: RecipeCategory
  difficulty: Difficulty
  prepTime: number
  cookTime: number
  servings: number
  description: string
  image: string
  imageUrl: string | null
  tags: string[]
  ingredients: string[]
  steps: string[]
  relatedRecipeIds: number[]
  status: RecipeStatus
}