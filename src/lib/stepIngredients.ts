/**
 * Mode cuisine : quels ingrédients sont cités dans l'étape en cours ?
 *
 * Repérage volontairement simple et prudent : on cherche le mot principal de
 * l'ingrédient (« farine » dans « 200 g de farine T55 ») dans le texte de
 * l'étape, singulier ou pluriel, sans accents. Mieux vaut ne rien signaler
 * que signaler un ingrédient qui n'y est pas.
 */

const STOP_WORDS = new Set([
  'd', 'l', 's', 'qu', 'de', 'du', 'des', 'la', 'le', 'les', 'un', 'une', 'et', 'ou', 'a', 'au', 'aux', 'en', 'pour',
  'g', 'kg', 'mg', 'l', 'cl', 'ml', 'dl', 'gr', 'gramme', 'grammes',
  'c', 'cs', 'cc', 'cuillere', 'cuilleres', 'cas', 'cac', 'soupe', 'cafe', 'the',
  'pincee', 'pincees', 'sachet', 'sachets', 'boite', 'boites', 'tranche', 'tranches',
  'gousse', 'gousses', 'brin', 'brins', 'feuille', 'feuilles', 'botte', 'bottes',
  'verre', 'verres', 'tasse', 'tasses', 'morceau', 'morceaux', 'filet', 'zeste', 'noix',
  'gros', 'grosse', 'grosses', 'petit', 'petite', 'petits', 'petites', 'moyen', 'moyenne',
  'frais', 'fraiche', 'fraiches', 'environ', 'bien', 'peu', 'quelques', 'facultatif',
])

export function normalizeCookingText(text: string): string {
  return text
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’'`]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function singular(word: string) {
  if (word.length > 4 && word.endsWith('aux')) return `${word.slice(0, -3)}al`
  if (word.length > 3 && (word.endsWith('s') || word.endsWith('x'))) return word.slice(0, -1)
  return word
}

/** Mot principal d'un ingrédient : premier mot significatif après quantité et unité. */
export function getIngredientKeyword(ingredient: string): string | null {
  const words = normalizeCookingText(ingredient)
    .split(' ')
    .filter((word) => word && !/^\d/.test(word) && !STOP_WORDS.has(word))
  const keyword = words[0]
  return keyword && keyword.length >= 3 ? singular(keyword) : null
}

/** Indices des ingrédients cités dans le texte de l'étape. */
export function getStepIngredientIndexes(step: string, ingredients: string[]): number[] {
  const stepWords = new Set(normalizeCookingText(step).split(' ').map(singular))
  const indexes: number[] = []
  ingredients.forEach((ingredient, index) => {
    const keyword = getIngredientKeyword(ingredient)
    if (keyword && stepWords.has(keyword)) indexes.push(index)
  })
  return indexes
}
