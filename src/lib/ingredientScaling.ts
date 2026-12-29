// Mise à l'échelle d'un ingrédient texte selon le nombre de portions :
// ajuste la quantité (entiers, décimales, fractions) et l'accord
// singulier/pluriel des unités et aliments courants.

const NICE_FRACTIONS: [number, string][] = [
  [1 / 4, '1/4'],
  [1 / 3, '1/3'],
  [1 / 2, '1/2'],
  [2 / 3, '2/3'],
  [3 / 4, '3/4'],
]

function formatScaledQuantity(value: number, asFraction = false) {
  // Personne ne pèse 133,33 g.
  if (value >= 20) return String(Math.round(value))

  if (asFraction) {
    const whole = Math.floor(value)
    const part = NICE_FRACTIONS.find(([size]) => Math.abs(value - whole - size) < 0.01)
    if (part) return whole > 0 ? `${whole} ${part[1]}` : part[1]
  }

  return String(Math.round(value * 100) / 100).replace('.', ',')
}

function parseFraction(value: string) {
  const [topValue, bottomValue] = value.split('/').map(Number)

  if (!topValue || !bottomValue) {
    return null
  }

  return topValue / bottomValue
}

/** Valeur numérique des fractions unicode courantes (« ½ », « ¾ », « ⅓ »...). */
const UNICODE_FRACTIONS: Record<string, number> = {
  '½': 1 / 2,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '¼': 1 / 4,
  '¾': 3 / 4,
  '⅕': 1 / 5,
  '⅖': 2 / 5,
  '⅗': 3 / 5,
  '⅘': 4 / 5,
  '⅙': 1 / 6,
  '⅚': 5 / 6,
  '⅛': 1 / 8,
  '⅜': 3 / 8,
  '⅝': 5 / 8,
  '⅞': 7 / 8,
}

const UNICODE_FRACTION_CLASS = Object.keys(UNICODE_FRACTIONS).join('')

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const INGREDIENT_AGREEMENTS = [
  {
    singular: 'œuf',
    plural: 'œufs',
    variants: ['œuf', 'œufs', 'oeuf', 'oeufs'],
  },
  {
    singular: 'tomate',
    plural: 'tomates',
    variants: ['tomate', 'tomates'],
  },
  {
    singular: 'oignon',
    plural: 'oignons',
    variants: ['oignon', 'oignons'],
  },
  {
    singular: 'courgette',
    plural: 'courgettes',
    variants: ['courgette', 'courgettes'],
  },
  {
    singular: 'carotte',
    plural: 'carottes',
    variants: ['carotte', 'carottes'],
  },
  {
    singular: 'pomme',
    plural: 'pommes',
    variants: ['pomme', 'pommes'],
  },
  {
    singular: 'pomme de terre',
    plural: 'pommes de terre',
    variants: ['pomme de terre', 'pommes de terre', 'patate', 'patates'],
  },
  {
    singular: 'citron',
    plural: 'citrons',
    variants: ['citron', 'citrons'],
  },
  {
    singular: 'banane',
    plural: 'bananes',
    variants: ['banane', 'bananes'],
  },
  {
    singular: 'gousse',
    plural: 'gousses',
    variants: ['gousse', 'gousses'],
  },
  {
    singular: 'tranche',
    plural: 'tranches',
    variants: ['tranche', 'tranches'],
  },
  {
    singular: 'boîte',
    plural: 'boîtes',
    variants: ['boîte', 'boîtes', 'boite', 'boites'],
  },
  {
    singular: 'sachet',
    plural: 'sachets',
    variants: ['sachet', 'sachets'],
  },
  {
    singular: 'verre',
    plural: 'verres',
    variants: ['verre', 'verres'],
  },
  {
    singular: 'cuillère',
    plural: 'cuillères',
    variants: ['cuillère', 'cuillères', 'cuillere', 'cuilleres'],
  },
  {
    singular: 'pincée',
    plural: 'pincées',
    variants: ['pincée', 'pincées', 'pincee', 'pincees'],
  },
  {
    singular: 'filet',
    plural: 'filets',
    variants: ['filet', 'filets'],
  },
  {
    singular: 'escalope',
    plural: 'escalopes',
    variants: ['escalope', 'escalopes'],
  },
  {
    singular: 'boule',
    plural: 'boules',
    variants: ['boule', 'boules'],
  },
  {
    singular: 'dé',
    plural: 'dés',
    // Pas « de » : « 80 de beurre » devenait « 160 dés beurre ».
    variants: ['dé', 'dés'],
  },
  {
    singular: 'gramme',
    plural: 'grammes',
    variants: ['gramme', 'grammes'],
  },
  {
    singular: 'litre',
    plural: 'litres',
    variants: ['litre', 'litres'],
  },
]

export function adjustIngredientAgreement(quantity: number, ingredientRest: string) {
  const shouldUsePlural = quantity > 1

  for (const agreement of INGREDIENT_AGREEMENTS) {
    const variants = [...agreement.variants].sort(
      (firstVariant, secondVariant) =>
        secondVariant.length - firstVariant.length,
    )

    const variantPattern = variants.map(escapeRegExp).join('|')

    const pattern = new RegExp(
      `^(\\s*)(${variantPattern})(?=\\s|$|,|\\.|-)`,
      'iu',
    )

    if (pattern.test(ingredientRest)) {
      return ingredientRest.replace(
        pattern,
        `$1${shouldUsePlural ? agreement.plural : agreement.singular}`,
      )
    }
  }

  return ingredientRest
}

/** Assemble le résultat : quantité recalculée + reste accordé (pluriel). */
function buildScaledResult(scaledQuantity: number, restOfIngredient: string, asFraction = false) {
  // « 1250 g de farine » se lit mieux en « 1,25 kg de farine ».
  const big = scaledQuantity >= 1000 && restOfIngredient.match(/^(\s*)(g|gr|grammes?|ml)\b(.*)$/iu)
  if (big) {
    const unit = /^g/i.test(big[2]) ? 'kg' : 'l'
    return `${formatScaledQuantity(scaledQuantity / 1000)}${big[1] || ' '}${unit}${big[3]}`
  }

  const adjustedRest = adjustIngredientAgreement(
    scaledQuantity,
    restOfIngredient,
  )

  return `${formatScaledQuantity(scaledQuantity, asFraction)}${adjustedRest}`
}

/** Quantité écrite au début d'un ingrédient ; `null` sans nombre, ou pour « 2 à 3 ». */
export function readQuantity(text: string): { value: number; rest: string } | null {
  const [, whole = '', fraction = '', rest = ''] =
    new RegExp(`^(\\d+(?:[.,]\\d+)?(?![\\d/]))?\\s*([${UNICODE_FRACTION_CLASS}]|\\d+/\\d+)?(.*)$`, 'su').exec(text.trim()) ?? []
  if ((!whole && !fraction) || /^\s*(?:-|–|—|à|to)\s*\d/iu.test(rest)) return null
  const part = fraction ? (UNICODE_FRACTIONS[fraction] ?? parseFraction(fraction) ?? 0) : 0
  return { value: Number(whole.replace(',', '.') || 0) + part, rest }
}

export function scaleIngredientText(
  ingredient: string,
  originalServings: number,
  selectedServings: number,
) {
  // Portions d'origine : le texte reste tel qu'il a été écrit.
  if (
    originalServings <= 0 ||
    selectedServings <= 0 ||
    originalServings === selectedServings
  ) {
    return ingredient
  }

  const multiplier = selectedServings / originalServings
  const trimmedIngredient = ingredient.trim()

  // Fourchette de quantités (« 2 à 3 », « 2-3 ») : on recalcule les deux bornes
  // en conservant le séparateur d'origine.
  const rangeMatch = trimmedIngredient.match(
    /^(\d+(?:[.,]\d+)?)(\s*(?:-|–|—|à|to)\s*)(\d+(?:[.,]\d+)?)(.*)$/iu,
  )

  if (rangeMatch) {
    const low = Number(rangeMatch[1].replace(',', '.')) * multiplier
    const high = Number(rangeMatch[3].replace(',', '.')) * multiplier
    const restOfIngredient = rangeMatch[4] ?? ''
    const adjustedRest = adjustIngredientAgreement(high, restOfIngredient)

    return `${formatScaledQuantity(low, true)}${rangeMatch[2]}${formatScaledQuantity(
      high,
      true,
    )}${adjustedRest}`
  }

  // Fraction unicode, éventuellement précédée d'un entier (« ½ », « 1 ½ »).
  const unicodeMatch = trimmedIngredient.match(
    new RegExp(`^(\\d+\\s*)?([${UNICODE_FRACTION_CLASS}])(.*)$`, 'u'),
  )

  if (unicodeMatch) {
    const wholePart = unicodeMatch[1] ? Number(unicodeMatch[1].trim()) : 0
    const quantity = wholePart + (UNICODE_FRACTIONS[unicodeMatch[2]] ?? 0)

    return buildScaledResult(quantity * multiplier, unicodeMatch[3] ?? '', true)
  }

  // Entier suivi d'une fraction (« 1 1/2 citron »).
  const mixedMatch = trimmedIngredient.match(/^(\d+)\s+(\d+\/\d+)(.*)$/)

  if (mixedMatch) {
    const part = parseFraction(mixedMatch[2])
    if (!part) return ingredient
    return buildScaledResult((Number(mixedMatch[1]) + part) * multiplier, mixedMatch[3] ?? '', true)
  }

  const fractionMatch = trimmedIngredient.match(/^(\d+)\/(\d+)(.*)$/)

  if (fractionMatch) {
    const quantity = parseFraction(`${fractionMatch[1]}/${fractionMatch[2]}`)

    if (!quantity) {
      return ingredient
    }

    return buildScaledResult(quantity * multiplier, fractionMatch[3] ?? '', true)
  }

  const decimalMatch = trimmedIngredient.match(/^(\d+(?:[.,]\d+)?)(.*)$/)

  if (!decimalMatch) {
    return ingredient
  }

  const quantity = Number(decimalMatch[1].replace(',', '.'))

  if (Number.isNaN(quantity)) {
    return ingredient
  }

  return buildScaledResult(quantity * multiplier, decimalMatch[2] ?? '')
}
