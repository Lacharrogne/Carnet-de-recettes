/**
 * Écrire les unités toujours pareil à l'écran : « 200g », « 50gr » et
 * « 1 càc » deviennent « 200 g », « 50 g » et « 1 cuillère à café ».
 * Pour l'affichage seulement : le texte enregistré ne change jamais.
 */

// Espace insécable : le nombre et son unité restent sur la même ligne.
const SPACE = '\u00a0'
const NOT_IN_WORD = "(?![\\p{L}\\p{N}'’])"

const WEIGHTS_AND_VOLUMES = new RegExp(
  `([\\d½⅓⅔¼¾])\\s*(kilogrammes?|kilos?|kg|grammes?|grs?|g|millilitres?|ml|centilitres?|cl|décilitres?|dl|litres?|l)${NOT_IN_WORD}(?:\\.(?=\\s+\\p{Ll}))?`,
  'giu',
)
const SPOONS = new RegExp(
  `(\\d+\\s*/\\s*\\d+|\\d+(?:[.,]\\d+)?|[½⅓⅔¼¾])\\s*(?:cuill[eè]res?|cuil+\\.?|c\\.?)\\s*(?:[àa]\\.?)?\\s*(soupe|caf[ée]|[sc]\\.?)${NOT_IN_WORD}`,
  'giu',
)

function shortUnit(unit: string) {
  const name = unit.toLowerCase()
  if (name.startsWith('k')) return 'kg'
  if (name.startsWith('g')) return 'g'
  if (name.startsWith('m')) return 'ml'
  if (name.startsWith('c')) return 'cl'
  if (name.startsWith('d')) return 'dl'
  return 'l'
}

export function displayUnits(text: string): string {
  return text
    .replace(WEIGHTS_AND_VOLUMES, (_, digit: string, unit: string) => `${digit}${SPACE}${shortUnit(unit)}`)
    .replace(SPOONS, (_, quantity: string, kind: string) => {
      const isMany = Number(quantity.replace(',', '.')) > 1
      return `${quantity}${SPACE}cuillère${isMany ? 's' : ''} à ${/^s/i.test(kind) ? 'soupe' : 'café'}`
    })
}
