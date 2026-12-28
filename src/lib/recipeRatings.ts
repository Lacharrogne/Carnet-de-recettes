import type { Recipe } from '../types/recipe'

/** Une note laissée sur une recette. `user_id` : la personne qui l'a donnée. */
export type RatingRow = { recipe_id: number; user_id: string | null; rating: number }

export type RecipeRating = { average: number; count: number }

/** En dessous, une seule personne suffirait à faire monter une recette. */
export const MIN_REVIEWS_TO_FEATURE = 3
/** Recettes mises en avant sur la page Recettes. */
export const FEATURED_COUNT = 3

export function averageRatings(rows: RatingRow[]): Map<number, RecipeRating> {
  const totals = new Map<number, { total: number; count: number }>()
  for (const { recipe_id, rating } of rows) {
    const current = totals.get(recipe_id) ?? { total: 0, count: 0 }
    totals.set(recipe_id, { total: current.total + rating, count: current.count + 1 })
  }
  return new Map(
    [...totals].map(([id, { total, count }]) => [id, { average: Math.round((total / count) * 10) / 10, count }]),
  )
}

/** Moyennes sans la note que l'auteur a donnée à sa propre recette. */
export function ratingsFromOthers(rows: RatingRow[], recipes: Recipe[]): Map<number, RecipeRating> {
  const authorOf = new Map(recipes.map((recipe) => [recipe.id, recipe.userId]))
  return averageRatings(
    rows.filter(({ recipe_id, user_id }) => {
      const author = authorOf.get(recipe_id)
      return !author || user_id !== author
    }),
  )
}

export type FeaturedRecipes = { kind: 'topRated' | 'latest'; recipes: Recipe[] }

/**
 * Ce que la page Recettes met en avant : les mieux notées par d'autres que leur
 * auteur, ou les dernières publiées tant qu'il n'y en a pas assez.
 */
export function pickFeatured(recipes: Recipe[], others: Map<number, RecipeRating>): FeaturedRecipes {
  const published = recipes.filter((recipe) => recipe.status === 'published')
  const noteOf = (recipe: Recipe) => others.get(recipe.id) ?? { average: 0, count: 0 }

  const topRated = published
    .filter((recipe) => noteOf(recipe).count >= MIN_REVIEWS_TO_FEATURE)
    .sort((a, b) => noteOf(b).average - noteOf(a).average || noteOf(b).count - noteOf(a).count || b.id - a.id)
  if (topRated.length >= FEATURED_COUNT) {
    return { kind: 'topRated', recipes: topRated.slice(0, FEATURED_COUNT) }
  }

  const latest = [...published].sort(
    (a, b) => Number(Boolean(b.imageUrl)) - Number(Boolean(a.imageUrl)) || b.id - a.id,
  )
  return { kind: 'latest', recipes: latest.slice(0, FEATURED_COUNT) }
}
