import { foodTokens, foodWords, genericFood, normalizeFood } from './foodWords'
import { formatMinutes } from './kitchenDuration'
import { getRecipeNutrition } from './recipeNutrition'

/**
 * À relire avant de partager une recette. Ces remarques n'empêchent jamais
 * d'enregistrer : mieux vaut en oublier une que d'en donner une fausse.
 */

// Seulement des aliments sans double sens : « crème », « pâte », « moule »,
// « orange » ou « noix » désignent aussi une préparation, un ustensile, une
// couleur ou une quantité (« une noix de beurre »).
const KNOWN_FOODS = new Map(
  `ail, oignon, échalote, carotte, tomate, courgette, aubergine, poivron, poireau, champignon, concombre, épinard, brocoli,
  chou-fleur, betterave, navet, fenouil, asperge, haricot vert, petit pois, pomme de terre, patate douce, avocat, gingembre, potiron,
  butternut, lentille, pois chiche, haricot rouge, haricot blanc, riz, quinoa, boulgour, pomme, poire, banane, citron, clémentine,
  pamplemousse, fraise, framboise, myrtille, abricot, ananas, mangue, kiwi, rhubarbe, basilic, persil, coriandre, menthe, ciboulette,
  aneth, estragon, thym, romarin, laurier, origan, poulet, boeuf, veau, porc, agneau, dinde, canard, jambon, lardon, bacon, chorizo,
  merguez, saucisse, saumon, thon, cabillaud, truite, crevette, lait, beurre, oeuf, yaourt, mozzarella, parmesan, emmental, gruyère,
  comté, cheddar, feta, chèvre, ricotta, mascarpone, fromage blanc, fromage frais, huile, vinaigre, moutarde, farine, sucre, levure,
  levure chimique, bicarbonate, maïzena, miel, chocolat, cacao, vanille, cannelle, muscade, paprika, curry, curcuma, cumin, piment,
  amande, pistache, noix de coco, lait de coco, olive, câpre, sauce soja, sésame, gélatine`
    .split(',')
    .map((name) => name.trim().replace(/\s+/g, ' '))
    .map((name) => [foodTokens(name)[0], name.replace('oe', 'œ')]),
)

// Un mot de la liste d'ingrédients qui en vaut un autre dans une étape.
const SAME_FOOD: Record<string, string[]> = {
  pomme_terre: ['patate_douce'],
  poulet: ['volaille', 'escalope'],
  lardon: ['bacon', 'lard', 'allumette', 'poitrine', 'pancetta'],
  bacon: ['lardon', 'poitrine'],
  saucisse: ['merguez', 'chipolata', 'knacki'],
  crevette: ['gamba'],
  beurre: ['margarine'],
  maizena: ['fecule'],
  chocolat: ['pepite'],
  porc: ['jambon', 'lardon', 'saucisse'],
}

/** Ce qui ressemble à un aliment sans en être un, retiré avant de lire l'étape. */
function readableStep(step: string) {
  return step
    .toLowerCase()
    .normalize('NFC')
    // « moule beurré et fariné », « eau salée », « papier huilé ».
    .replace(/(^|[^\p{L}])(?:beurr|farin|sucr|huil|citronn|vinaigr|vanill|chocolat|piment|miell)ée?s?(?!\p{L})/gu, '$1 ')
    // « sans piment », et la quantité « 2 c. à café ».
    .replace(/(^|[^\p{L}])sans\s+\p{L}+/gu, '$1 ')
    .replace(/(^|[^\p{L}])(?:cuill?\p{L}*|c)\.?\s*(?:à|a)\.?\s*(?:café|thé|soupe|dessert)(?!\p{L})/gu, '$1 ')
    // « de la même taille qu'une noix », « gros comme un œuf » : une comparaison.
    .replace(/(^|[^\p{L}])(?:comme|qu['’])\s*(?:un|une|des)\s+\p{L}+/gu, '$1 ')
}

export type MissingIngredient = { name: string; step: number }

/** Aliments connus cités dans une étape (numérotée à partir de 1) et absents de la liste. */
export function missingStepIngredients(ingredients: string[], steps: string[]): MissingIngredient[] {
  const listed = ingredients.filter((item) => item.trim())
  if (listed.length === 0) return []

  // Tous les mots de la liste comptent, même ceux qu'une huile ou une sauce avale.
  const known = new Set(
    listed.flatMap((item) => [...foodTokens(item), ...foodWords(item)]).flatMap((token) => [token, ...token.split('_')]),
  )
  // « Fromage râpé » vaut pour le parmesan, mais pas « fromage blanc ».
  const tokens = new Set(listed.flatMap(foodTokens))
  const families = new Set([...tokens].map(genericFood))

  const isListed = (token: string) =>
    token.split('_').some((part) => known.has(part)) ||
    tokens.has(genericFood(token)) ||
    families.has(token) ||
    (SAME_FOOD[token] ?? []).some((other) => known.has(other) || other.split('_').every((part) => known.has(part)))

  const missing = new Map<string, MissingIngredient>()
  steps.forEach((step, index) => {
    const text = readableStep(step)
    for (const token of text.split(/[,;.:()/]|\s(?:et|ou|dans|avec|puis|sur)\s/).flatMap(foodTokens)) {
      const name = KNOWN_FOODS.get(token)
      if (!name || missing.has(token) || isListed(token)) continue
      missing.set(token, {
        name: token === 'huile' && /huile d['’]\s?olive/.test(text) ? 'huile d’olive' : name,
        step: index + 1,
      })
    }
  })
  return [...missing.values()]
}

// Ce qui se pèse ou se mesure, jamais à la pièce. « 12 carrés de chocolat » commence par
// « carrés » : rien à signaler. Pas d'aliment qui se compte (« 12 crevettes », « 10 sucres »).
const WEIGHED = new Set(
  `farine, sucre, beurre, riz, quinoa, boulgour, semoule, lentilles, cacao, chocolat, miel, maizena, fecule, levure,
  parmesan, emmental, gruyere, mascarpone, ricotta, viande`.split(',').map((name) => name.trim()),
)
const POURED = new Set(['lait', 'creme', 'eau', 'huile', 'vin', 'vinaigre', 'bouillon', 'coulis', 'jus'])

/** « 80 de beurre » → « 80 de beurre : voulez-vous dire 80 g ? » */
export function missingUnits(ingredients: string[]): string[] {
  return ingredients.flatMap((ingredient) => {
    const text = ingredient.trim()
    // « 80 de beurre », « 80 à 100 de beurre », « 80 beurre » ; l'espace écarte « 80g » et « 1/2 ».
    const match = text.match(/^((?:\d+(?:[.,]\d+)?\s*(?:à|-)\s*)?(\d+(?:[.,]\d+)?))\s+(d(?:e|u)\s+|d['’]\s?)?(.+)$/i)
    if (!match) return []
    const [, quantity, last, link, name] = match
    // En dessous de 10, on ne devine pas : « 1 de chaque », « 2 farines ».
    if (Number(last.replace(',', '.')) < 10) return []

    const food = normalizeFood(name).split(' ')[0]
    if (POURED.has(food)) return [`${text}\u00a0: voulez-vous dire ${quantity} ml, ou ${quantity} cl\u00a0?`]
    if (link || WEIGHED.has(food)) return [`${text}\u00a0: voulez-vous dire ${quantity} g\u00a0?`]
    return []
  })
}

/** Au-delà, une recette n'est plus « Rapide » (préparation et cuisson). */
export const QUICK_MAX_MINUTES = 30

/** Calories par personne au-delà desquelles « Healthy » étonne. `null` : seuil pas encore choisi, rien n'est signalé. */
export const HEALTHY_MAX_KCAL: number | null = null

type Tagged = { tags: string[]; minutes: number; servings: number; ingredients: string[] }

/** Étiquettes que la recette contredit. */
export function tagWarnings({ tags, minutes, servings, ingredients }: Tagged, maxKcal = HEALTHY_MAX_KCAL): string[] {
  const warnings: string[] = []
  if (tags.includes('Rapide') && minutes > QUICK_MAX_MINUTES) {
    warnings.push(
      `L’étiquette « Rapide » est cochée, mais la recette demande ${formatMinutes(minutes)}. Elle convient jusqu’à ${QUICK_MAX_MINUTES} min.`,
    )
  }
  if (tags.includes('Healthy') && maxKcal !== null) {
    // Un aliment non reconnu compte pour zéro : le vrai total est plutôt au-dessus.
    const { kcal } = getRecipeNutrition({ ingredients, servings }).perServing
    if (kcal > maxKcal) {
      warnings.push(
        `L’étiquette « Healthy » est cochée, mais la recette compte environ ${kcal} kcal par personne (estimation). Vérifiez l’étiquette, ou le nombre de personnes.`,
      )
    }
  }
  return warnings
}

type Checked = Tagged & { hasPhoto: boolean; steps: string[] }

/** Phrases à montrer au moment de partager. Vide : rien à signaler. */
export function publishWarnings({ hasPhoto, steps, ...recipe }: Checked): string[] {
  const { ingredients } = recipe
  const warnings: string[] = []
  if (!hasPhoto) {
    warnings.push('Il n’y a pas de photo. Les recettes avec photo sont montrées en premier.')
  }

  const missing = missingStepIngredients(ingredients, steps)
  if (missing.length > 0) {
    const names = missing.map(({ name, step }) => `${name} (étape ${step})`).join(', ')
    warnings.push(
      missing.length > 1
        ? `Ces ingrédients sont cités dans les étapes, mais pas dans la liste : ${names}.`
        : `Cet ingrédient est cité dans les étapes, mais pas dans la liste : ${names}.`,
    )
  }
  return [...warnings, ...missingUnits(ingredients), ...tagWarnings(recipe)]
}
