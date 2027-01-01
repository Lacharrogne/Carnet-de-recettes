import { foodTokens, genericFood, isBasicIngredient } from './foodWords'
import { parseQuantityInfo, type QuantityInfo } from './shoppingAggregation'
import {
  INGREDIENT_NUTRITION,
  type NutritionFacts,
} from '../data/ingredientNutrition'
import type { Recipe } from '../types/recipe'

/**
 * Estimation NUTRITION + COÛT d'une recette à partir de ses ingrédients
 * (texte libre). On parse chaque ligne (quantité + unité + nom), on convertit
 * en grammes, puis on somme via la table de référence. C'est une ESTIMATION :
 * `coverage` indique la part d'ingrédients reconnus.
 */
export type RecipeNutrition = {
  perServing: { kcal: number; prot: number; carb: number; fat: number }
  /** Coûts non arrondis : `formatEuro` arrondit à l'affichage. */
  totalCost: number
  costPerServing: number
  recognized: number
  totalIngredients: number
  /** Part d'ingrédients reconnus (0 → 1). */
  coverage: number
}

// Poids approximatif (g) d'une unité « contenant ».
const CONTAINER_GRAMS: Record<string, number> = {
  'cuillere-a-soupe': 15,
  'cuillere-a-cafe': 5,
  pincee: 1,
  gousse: 5,
  tranche: 25,
  verre: 200,
  boite: 250,
  conserve: 250,
  bocal: 250,
  feuille: 1,
  brin: 1,
  branche: 5,
  botte: 50,
  bouquet: 30,
  poignee: 30,
  pot: 125,
  brique: 200,
  cube: 10,
  boule: 125,
  bol: 250,
  tasse: 200,
  goutte: 0.05,
}

// Un sachet de levure ou de gélatine pèse peu ; un sachet de riz, on ne sait pas.
const SMALL_SACHET_FOODS = new Set(['levure', 'levure_chimique', 'sucre_vanille', 'bicarbonate', 'gelatine', 'agar', 'safran', 'epice'])
const SMALL_SACHET_GRAMS = 9

const DEFAULT_PIECE_GRAMS = 60

/** Découpe un nom nettoyé en mots (sans vides). */
function toWords(text: string): string[] {
  return text
    .split(/\s+/)
    .map((word) => word.trim())
    .filter(Boolean)
}

/** Variante singulier d'un mot (retire un « s » ou « x » final). */
function singular(word: string): string {
  if (word.length > 3 && (word.endsWith('s') || word.endsWith('x'))) {
    return word.slice(0, -1)
  }
  return word
}

/**
 * Retrouve les infos nutritionnelles d'un nom nettoyé.
 *
 * On travaille MOT À MOT (et non par sous-chaîne) pour éviter les faux positifs
 * du type « volaille » qui contient « ail », ou « the » qui apparaît dans
 * beaucoup de mots. Une clé n'est retenue que si TOUS ses mots figurent dans le
 * nom. En cas de plusieurs correspondances, on garde la plus spécifique
 * (le plus de mots, puis la plus longue) : « huile olive » l'emporte sur « huile ».
 */
function lookupFacts(name: string, token: string | undefined): NutritionFacts | null {
  const exact = INGREDIENT_NUTRITION[name]
  if (exact) return exact

  // Aliment en plusieurs mots : « lait d'amande » n'est pas de l'amande.
  if (token?.includes('_')) {
    const compound = INGREDIENT_NUTRITION[token.replace(/_/g, ' ')]
    if (compound) return compound
  }

  const nameWords = new Set<string>()
  for (const word of toWords(name)) {
    nameWords.add(word)
    nameWords.add(singular(word))
  }

  let best: NutritionFacts | null = null
  let bestScore = 0

  for (const key of Object.keys(INGREDIENT_NUTRITION)) {
    const keyWords = toWords(key)
    const allPresent = keyWords.every(
      (keyWord) => nameWords.has(keyWord) || nameWords.has(singular(keyWord)),
    )
    if (!allPresent) continue

    // Plus la clé a de mots, plus elle est spécifique.
    const score = keyWords.length * 1000 + key.length
    if (score > bestScore) {
      bestScore = score
      best = INGREDIENT_NUTRITION[key]
    }
  }

  if (best || !token) return best
  return INGREDIENT_NUTRITION[token] ?? INGREDIENT_NUTRITION[genericFood(token).replace(/_/g, ' ')] ?? null
}

/** Convertit une quantité analysée en grammes (ou null si non estimable). */
function toGrams(quantity: QuantityInfo, facts: NutritionFacts, token: string | undefined): number | null {
  switch (quantity.unitKind) {
    case 'weight':
      return quantity.baseValue // déjà en grammes
    case 'volume':
      return quantity.baseValue // ml ≈ g (densité ~1)
    case 'piece':
      return quantity.baseValue * (facts.gramsPerPiece ?? DEFAULT_PIECE_GRAMS)
    case 'container': {
      if (quantity.baseUnit === 'sachet') {
        return token && SMALL_SACHET_FOODS.has(token) ? quantity.baseValue * SMALL_SACHET_GRAMS : null
      }
      const grams = CONTAINER_GRAMS[quantity.baseUnit]
      return grams ? quantity.baseValue * grams : null
    }
    default:
      return null
  }
}

export function getRecipeNutrition(recipe: Pick<Recipe, 'ingredients' | 'servings'>): RecipeNutrition {
  const ingredients = recipe.ingredients.filter(
    // Sel, poivre, eau : rien à compter, donc rien « d'inconnu » non plus.
    (ingredient) => ingredient.trim().length > 0 && !isBasicIngredient(ingredient),
  )

  let kcal = 0
  let prot = 0
  let carb = 0
  let fat = 0
  let cost = 0
  let recognized = 0

  for (const ingredient of ingredients) {
    const quantity = parseQuantityInfo(ingredient, '')
    if (!quantity || !quantity.name) continue

    const [token] = foodTokens(ingredient)
    const facts = lookupFacts(quantity.name, token)
    if (!facts) continue

    const grams = toGrams(quantity, facts, token)
    if (grams === null || grams <= 0) continue

    kcal += (facts.kcal * grams) / 100
    prot += (facts.prot * grams) / 100
    carb += (facts.carb * grams) / 100
    fat += (facts.fat * grams) / 100
    cost += (facts.eurPerKg * grams) / 1000
    recognized += 1
  }

  const servings = Math.max(1, recipe.servings || 1)

  return {
    perServing: {
      kcal: Math.round(kcal / servings),
      prot: Math.round(prot / servings),
      carb: Math.round(carb / servings),
      fat: Math.round(fat / servings),
    },
    totalCost: cost,
    costPerServing: cost / servings,
    recognized,
    totalIngredients: ingredients.length,
    coverage: ingredients.length > 0 ? recognized / ingredients.length : 0,
  }
}

/** Formatte un prix en euros (« 3,20 € »). */
export function formatEuro(value: number): string {
  return `${value.toFixed(2).replace('.', ',')} €`
}
