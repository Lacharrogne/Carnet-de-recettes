/**
 * Nombre entier pour la base : les temps et les portions d'une recette sont
 * des colonnes entières, « 12,5 » y ferait refuser toute la recette.
 */
export function wholeNumber(value: string | number, min: number): number {
  const parsed = Number(String(value).trim().replace(',', '.'))
  if (!Number.isFinite(parsed)) return min
  return Math.min(100_000, Math.max(min, Math.round(parsed)))
}
