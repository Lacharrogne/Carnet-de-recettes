import type { Recipe } from '../types/recipe'

/** Recettes montrées sur la page Découvrir. */
export const LATEST_COUNT = 6
/** En dessous, la page invite à partager une recette. */
const MIN_AUTHORS = 3

/** Une adresse e-mail, même au milieu d'une phrase. */
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/

/** Pseudo montré aux autres : jamais une adresse e-mail. */
export function publicName(username: string | null | undefined): string {
  const name = username?.trim() ?? ''
  return name && !EMAIL.test(name) ? name : 'Un gourmand'
}

/** Présentation montrée aux autres, vide si elle contient une adresse e-mail. */
export function publicBio(bio: string | null | undefined): string {
  const text = bio?.trim() ?? ''
  return EMAIL.test(text) ? '' : text
}

export type SharingAuthor = { id: string; count: number; latest: Recipe }

/**
 * Ce que la page Découvrir montre, à partir des recettes de la plus récente à la
 * plus ancienne. Seules celles partagées avec tout le monde comptent : une recette
 * privée ou réservée aux amis ne fait pas apparaître son auteur.
 */
export function discover(recipes: Recipe[]) {
  const shared = recipes.filter((recipe) => recipe.status === 'published')
  const authors = new Map<string, SharingAuthor>()
  for (const recipe of shared) {
    if (!recipe.userId) continue
    const known = authors.get(recipe.userId)
    if (known) known.count += 1
    else authors.set(recipe.userId, { id: recipe.userId, count: 1, latest: recipe })
  }
  return {
    latest: shared.slice(0, LATEST_COUNT),
    total: shared.length,
    // `Map` garde l'ordre d'arrivée : l'auteur de la recette la plus récente d'abord.
    authors: [...authors.values()],
    isThin: shared.length < LATEST_COUNT || authors.size < MIN_AUTHORS,
  }
}
