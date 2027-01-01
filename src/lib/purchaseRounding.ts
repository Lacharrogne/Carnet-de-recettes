import type { UnitKind } from './shoppingAggregation'

/**
 * Quantité à acheter pour ce que demandent les recettes, sur le total d'une
 * ligne. Pour l'affichage seulement : rien n'est changé en base.
 */

/** Ce qui s'achète entier, parmi les contenants. Cuillères, pincées, gousses, tranches… restent telles quelles. */
const WHOLE_UNITS = new Set([
  'boite', 'sachet', 'pot', 'bocal', 'conserve', 'brique', 'cube', 'paquet', 'barquette', 'bouteille', 'rouleau', 'botte', 'bouquet', 'boule',
])

/** « 1/2 jus de citron », « 1/2 noix de beurre » : une dose, pas un article. */
const DOSE =
  /^(?:petite?s? |grosse?s? |bonne?s? )?(?:jus|zeste|louche|morceau|part|rondelle|lamelle|trait|dose|pointe|cm|centimetre|quart|noix (?:de|d) |noisette (?:de|d) |filet (?:de |d )(?:huile|vinaigre|citron|miel|jus))/

/** Demander 0,33 trois fois donne 0,99 : c'est un. */
const CLOSE = 0.03

const plain = (text: string) =>
  text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').trim()

export type PurchaseNeed = {
  /** En grammes, en millilitres, ou en nombre. */
  total: number
  unitKind: UnitKind
  baseUnit: string
  /** Nom écrit après la quantité. */
  name: string
  isKnownFood: boolean
}

function roundMeasure(total: number): number {
  // Une dose de levure ou de safran reste exacte ; 125 g ou 375 g sont des formats de paquet.
  if (total < 10 || (total < 1000 && total % 25 === 0)) return total
  const step = total < 100 ? 5 : total <= 1000 ? 10 : 50
  return Math.ceil(Math.round((total / step) * 1000) / 1000) * step
}

export function amountToBuy({ total, unitKind, baseUnit, name, isKnownFood }: PurchaseNeed): number {
  if (unitKind === 'weight' || unitKind === 'volume') return roundMeasure(total)
  const isWhole = unitKind === 'piece' ? isKnownFood && !DOSE.test(plain(name)) : WHOLE_UNITS.has(baseUnit)
  return isWhole ? Math.max(1, Math.ceil(total - CLOSE)) : total
}

const PARTS: [number, string][] = [[1 / 4, '1/4'], [1 / 3, '1/3'], [1 / 2, '1/2'], [2 / 3, '2/3'], [3 / 4, '3/4']]

/** Ce qui sera utilisé : « 1/2 », « 1 1/2 », « environ 1/4 ». `null` quand presque tout y passe. */
export function describeUsed(total: number): string | null {
  const whole = Math.floor(total + CLOSE)
  const rest = total - whole
  if (rest <= CLOSE) return null
  const part = PARTS.find(([size]) => rest <= size + 0.01)
  if (!part) return null
  const isExact = Math.abs(rest - part[0]) <= 0.01
  return `${isExact ? '' : 'environ '}${whole > 0 ? `${whole} ` : ''}${part[1]}`
}
