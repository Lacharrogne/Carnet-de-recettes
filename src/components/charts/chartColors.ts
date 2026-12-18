import { CATEGORY_ORDER } from '../../lib/chartData'
import type { RecipeCategory } from '../../types/recipe'

/**
 * Couleurs des graphiques, tirées de l'identité « Pop autocollant » (même
 * palette vérifiée que dans les autres carnets : daltonisme, écart de teinte,
 * clarté, sur fond blanc). Ordre : Électrique, Tomate, Pomme, Soleil foncé,
 * Bonbon ; au-delà, « Autres » en gris. Soleil, Pomme et Bonbon passent sous
 * 3:1 de contraste : toujours accompagnées d'une légende chiffrée.
 */
export const SERIES_COLORS = ['#4361ff', '#ff5b3a', '#2bc07e', '#e8a200', '#ff8ac8'] as const
export const OTHER_COLOR = '#c9bfd0'
const SERIES_TEXT = ['#ffffff', '#22183a', '#22183a', '#22183a', '#22183a'] as const

export const INK = '#22183a'

export function seriesColor(slot: number): string {
  return slot >= 0 && slot < SERIES_COLORS.length ? SERIES_COLORS[slot] : OTHER_COLOR
}

export function seriesText(slot: number): string {
  return slot >= 0 && slot < SERIES_TEXT.length ? SERIES_TEXT[slot] : INK
}

/** Une catégorie garde toujours sa couleur (Boisson, la 6e, en gris). */
export function categorySlot(category: RecipeCategory): number {
  const index = CATEGORY_ORDER.indexOf(category)
  return index < SERIES_COLORS.length ? index : -1
}

