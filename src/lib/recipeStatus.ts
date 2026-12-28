import type { Recipe, RecipeStatus } from '../types/recipe'

/**
 * Qui voit une recette, entre l'appli et la base (migrations 0025 et 0036).
 *
 * « Amis » s'écrit `draft` + `shared_with_friends`. Ne jamais écrire
 * « friends » dans `status` : la base montre à tous ce qui n'est pas `draft`.
 */
type StatusColumns = { status?: string | null; shared_with_friends?: boolean | null }

export function readStatus({ status, shared_with_friends }: StatusColumns): RecipeStatus {
  if (status !== 'draft') return 'published'
  return shared_with_friends ? 'friends' : 'draft'
}

export function statusColumns(status: RecipeStatus) {
  return {
    status: status === 'published' ? 'published' : 'draft',
    shared_with_friends: status === 'friends',
  }
}

/** La recette a-t-elle sa place dans les listes de cette personne ? La base, elle, décide de l'accès. */
export function isListedFor(recipe: Pick<Recipe, 'status' | 'userId'>, myId: string, friendIds: string[]): boolean {
  if (recipe.status === 'published' || recipe.userId === myId) return true
  return recipe.status === 'friends' && recipe.userId !== null && friendIds.includes(recipe.userId)
}

export const STATUS_BADGES: Record<Exclude<RecipeStatus, 'published'>, string> = {
  draft: '🔒 Privée',
  friends: '👥 Amis',
}
