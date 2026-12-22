/** Durée en minutes, écrite comme sur une recette : 45 → « 45 min », 90 → « 1 h 30 ». */
export function formatMinutes(minutes: number): string {
  const total = Math.max(0, Math.round(minutes))
  if (total < 60) return `${total} min`
  const rest = total % 60
  return rest === 0 ? `${Math.floor(total / 60)} h` : `${Math.floor(total / 60)} h ${String(rest).padStart(2, '0')}`
}

/** Champ texte du formulaire en position de curseur ; `null` s'il est vide ou illisible. */
export function sliderValueOf(text: string): number | null {
  const trimmed = text.trim().replace(',', '.')
  if (!trimmed) return null
  const value = Number(trimmed)
  return Number.isFinite(value) && value >= 0 ? value : null
}
