import { foodTokens, foodWords, genericFood, isBasicIngredient, normalizeFood, phrases, readTokens } from './foodWords'
import { isKnownFood } from './shoppingAggregation'
import type { Recipe } from '../types/recipe'

export type FridgeRecipeMatch = {
  recipe: Recipe
  matchedIngredients: string[]
  missingIngredients: string[]
  missingCount: number
  score: number
}

// Suggestions « anti-gaspi » proposées en accès rapide.
export const ANTI_WASTE_INGREDIENTS = [
  'Courgettes',
  'Tomates',
  'Œufs',
  'Crème',
  'Jambon',
  'Fromage',
  'Poulet',
  'Pommes de terre',
  'Carottes',
  'Riz',
]

/** Forme comparable d'un libellé, pour repérer les doublons de la saisie. */
export const normalizeText = normalizeFood

// Découpe la saisie libre du frigo en ingrédients distincts.
export function parseFridgeIngredients(value: string) {
  return Array.from(
    new Set(
      value
        .split(/[\n,;]+/)
        .map((ingredient) => ingredient.trim())
        .filter(Boolean),
    ),
  )
}

// Déduplique en conservant le libellé d'origine.
export function getUniqueIngredients(ingredients: string[]) {
  const uniqueIngredients = new Map<string, string>()

  ingredients.forEach((ingredient) => {
    const normalizedIngredient = foodWords(ingredient).join(' ')

    if (normalizedIngredient) {
      uniqueIngredients.set(normalizedIngredient, ingredient)
    }
  })

  return Array.from(uniqueIngredients.values())
}

/** Noms composés que le frigo distingue, en plus de ceux de `foodWords.ts`. */
const PRODUCTS = phrases(`
  lait concentré, lait condensé, lait entier concentré, lait écrémé concentré, lait en poudre, lait végétal, lait ribot, lait fermenté,
  crème pâtissière, crème dessert, crème glacée, crème de tartre, beurre de cacahouète,
  pâte à tarte, pâte à crêpe, pâte à choux, pâte levée, pâte de fruit, pâte de datte,
  tomate séchée, abricot sec, figue sèche, banane séchée, fruit sec, fruit confit, pain d'épice,
  fond de veau, fond de volaille, pomme dauphine, pomme duchesse, eau de vie, eau gazeuse, eau de coco
`)

/** Une partie ou une forme de l'aliment qui suit : « allumettes de bacon » est du bacon. */
const PART_WORDS = new Set(foodWords('allumette graine pepite tablette carre gigot cote epaule lard'))

/** Un produit à part entière, inconnu des rayons : « graisse de canard » n'est pas du canard. */
const PRODUCT_WORDS = new Set(foodWords('graisse fumet tarte quiche pizza cake galette crepe soupe nem'))

/** Ce qui suit décrit l'aliment ou le prépare : « pur beurre », « au lait », « pour la plaque ». */
const DESCRIPTION =
  /[^\p{L}](?:aux?(?!\s+(?:soja|coco|lait de))|à la|à l['’]|avec|sans|pour|purs?|pures?|goût|saveur|façon|type)[^\p{L}].*/iu

/** Produits dont la suite du nom compte : « huile de sésame » n'est pas « huile d'olive ». */
const NAMED = new Set(['huile', 'vinaigre', 'bouillon', 'sirop', 'sauce', 'confiture', 'compote', 'liqueur', 'arome', 'extrait'])
/** Ceux-là ne se remplacent pas par le nom court : « vinaigre » ne dit pas lequel. */
const NAMED_ONLY = new Set(['vinaigre', 'sirop', 'sauce', 'liqueur'])
const NAMELESS = new Set(foodWords('neutre végétal végétale friture cuisson'))
const SAME_NAME: Record<string, string> = { poule: 'volaille', poulet: 'volaille' }

type MainFood = { token: string; name: string | null }

/** Aliment principal d'un ingrédient, et la suite de son nom si elle compte. */
function readMainFood(text: string): MainFood | null {
  // « pâté » et « pâte » ne diffèrent que par un accent.
  const written = text.normalize('NFC').replace(/(^|[^\p{L}])pâtés?(?!\p{L})/giu, '$1terrine')
  const short = written.replace(DESCRIPTION, '')
  const source = readTokens(short, PRODUCTS).length > 0 ? short : written

  const all = readTokens(source, PRODUCTS)
  const tokens = all.filter((token) => !isBasicIngredient(token))
  // « belles tomates », « bâton de cannelle » : le premier mot que les courses savent ranger.
  const start = tokens.findIndex(
    (token, index) =>
      token.includes('_') ||
      PRODUCT_WORDS.has(token) ||
      (isKnownFood(token) && !(PART_WORDS.has(token) && index < tokens.length - 1)),
  )
  let token = tokens[Math.max(start, 0)] ?? all[0]
  if (!token) return null

  // « fromage de chèvre » : le nom précis plutôt que la famille.
  const next = tokens[start + 1]
  if (start >= 0 && next && genericFood(next) === token) token = next

  if (!NAMED.has(token)) return { token, name: null }
  const words = foodWords(source)
  const [name] = foodTokens(words.slice(words.indexOf(token) + 1).join(' '))
  return { token, name: name && !NAMELESS.has(name) ? (SAME_NAME[name] ?? name) : null }
}

/** « 1 sucrine ou salade de votre choix » : chaque possibilité, une par une. */
const readChoices = (ingredient: string) =>
  ingredient
    .split(/\sou\s|\/(?!\d)/i)
    .map(readMainFood)
    .filter((food): food is MainFood => food !== null)

/** La famille ne suffit pas : avec du sucre, on n'a pas de sucre glace. */
const isOwnProduct = (token: string) => /^(?:sucre|farine)_/.test(token)

function isSameFood(wanted: MainFood, available: MainFood) {
  if (wanted.token === available.token) {
    if (wanted.name === available.name || !wanted.name) return true
    return !available.name && !NAMED_ONLY.has(wanted.token)
  }
  if (isOwnProduct(wanted.token) || isOwnProduct(available.token)) return false
  return genericFood(wanted.token) === available.token || wanted.token === genericFood(available.token)
}

/**
 * Vrai si l'ingrédient d'une recette correspond à l'un des disponibles. On
 * compare l'aliment **principal**, jamais un mot cité plus loin (« pâte
 * feuilletée pur beurre » n'est pas du beurre). Une famille couvre ses membres
 * et l'inverse (« fromage » va avec « mozzarella »), mais pas un membre avec un
 * autre.
 */
export function ingredientMatches(
  recipeIngredient: string,
  availableIngredients: string[],
) {
  const wanted = readChoices(recipeIngredient)

  return availableIngredients.some((availableIngredient) => {
    const available = readMainFood(availableIngredient)
    return available !== null && wanted.some((food) => isSameFood(food, available))
  })
}

// Vrai si la recette emploie l'ingrédient donné.
export function recipeUsesIngredient(recipe: Recipe, ingredient: string) {
  if (!ingredient.trim()) {
    return false
  }

  return recipe.ingredients.some((recipeIngredient) =>
    ingredientMatches(recipeIngredient, [ingredient]),
  )
}

// Compare une recette aux ingrédients disponibles : présents, manquants
// et score de couverture (0-100).
export function analyzeRecipe(
  recipe: Recipe,
  availableIngredients: string[],
): FridgeRecipeMatch {
  // Sel, poivre et eau : on en a toujours, ils ne comptent ni pour ni contre.
  const recipeIngredients = recipe.ingredients.filter(
    (ingredient) => ingredient.trim() && !isBasicIngredient(ingredient),
  )

  const matchedIngredients = recipeIngredients.filter((ingredient) =>
    ingredientMatches(ingredient, availableIngredients),
  )

  const missingIngredients = recipeIngredients.filter(
    (ingredient) => !ingredientMatches(ingredient, availableIngredients),
  )

  const score =
    recipeIngredients.length > 0
      ? Math.round((matchedIngredients.length / recipeIngredients.length) * 100)
      : 0

  return {
    recipe,
    matchedIngredients,
    missingIngredients,
    missingCount: missingIngredients.length,
    score,
  }
}
