import type { CookingHistory } from './cookingHistory'
import { reachedMilestone, type Celebration } from './playful'

/** Paliers de plats cuisinés (au total) qui méritent une fête. */
export const COOKED_MILESTONES = [1, 5, 10, 25, 50, 100, 200]

/** Paliers de recettes différentes cuisinées. */
export const DISTINCT_MILESTONES = [10, 25, 50, 100]

/** Nombre total de « J'ai cuisiné ça », toutes recettes confondues. */
export function countCooked(history: CookingHistory) {
  return Object.values(history).reduce(
    (total, entry) => total + (entry?.count ?? 0),
    0,
  )
}

/** Nombre de recettes différentes déjà cuisinées au moins une fois. */
export function countDistinctCooked(history: CookingHistory) {
  return Object.values(history).filter((entry) => (entry?.count ?? 0) > 0).length
}

/**
 * Choisit la réussite à fêter après un « J'ai cuisiné ça » : un palier de
 * recettes différentes, sinon un palier de plats cuisinés. Null sinon.
 */
export function pickCookingCelebration(
  before: CookingHistory,
  after: CookingHistory,
): Celebration | null {
  const distinct = reachedMilestone(
    countDistinctCooked(before),
    countDistinctCooked(after),
    DISTINCT_MILESTONES,
  )
  if (distinct) {
    return {
      title: `${distinct} recettes différentes !`,
      message: 'Votre carnet prend de belles couleurs. Bravo !',
      emojis: ['📖', '👩‍🍳', '🎉', '✨'],
    }
  }

  const total = reachedMilestone(countCooked(before), countCooked(after), COOKED_MILESTONES)
  if (total === 1) {
    return {
      title: 'Premier plat cuisiné !',
      message: 'Le début d’une belle aventure en cuisine.',
      emojis: ['👩‍🍳', '🎉', '🍽️', '✨'],
    }
  }
  if (total) {
    return {
      title: `${total} plats cuisinés !`,
      message: 'Quel chef ! Continuez comme ça.',
      emojis: ['👩‍🍳', '🏆', '🍽️', '🎉'],
    }
  }

  return null
}
