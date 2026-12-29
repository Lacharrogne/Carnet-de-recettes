import { PLAIN_FOODS, PLAIN_WORDS } from '../data/knownFoods'
import { foodPhrase, hasPhrase, isDetailWord, isLinkWord, phrases, SPOON } from './foodWords'
import type { Recipe } from '../types/recipe'

/**
 * Déduit les « régimes » d'une recette à partir de ses ingrédients. C'est une
 * ESTIMATION, pratique pour filtrer, jamais une garantie en cas d'allergie.
 *
 * Chaque ingrédient a trois états par régime :
 * - `no`    : incompatible (de la farine pour « sans gluten ») ;
 * - `check` : à vérifier. Produit transformé dont la composition dépend de la
 *   marque (saucisse, bouillon cube, sauce…), ou aliment non reconnu ;
 * - `ok`    : aliment brut connu, sans rien de contraire.
 */
export type DietKey = 'vegetarian' | 'vegan' | 'glutenFree' | 'lactoseFree'

export type RecipeDiets = Record<DietKey, boolean>

export type DietStatus = 'ok' | 'check' | 'no'

const PLANTS = '(?:vegetal|vegetale|vegan|coco|amande|soja|avoine|riz|noisette|cajou|cacahuete|arachide|chanvre|epeautre|sesame)'

/** Végétal malgré son nom : effacé avant de chercher des produits animaux. */
const PLANT_NAMES = [
  new RegExp(` (?:lait|beurre|creme|yaourt|fromage|boisson|margarine|puree)(?: vegetal| vegetale)? ${PLANTS}(?= )`, 'g'),
  / (?:creme) (?:marron|cassis|balsamique|tartre|menthe|chataigne|pruneau)(?= )/g,
  / beurre (?:cacao|karite|pomme)(?= )/g,
  / haricot beurre(?= )/g,
  / (?:steak|saucisse|viande|hache|escalope|jambon|lardon|galette) (?:vegetal|vegetale|vegan|soja|tofu|pois)(?= )/g,
  / (?:tomate )?coeur boeuf(?= )/g,
  / pied mouton(?= )/g,
]

const MEAT = phrases(`viande, boeuf, veau, porc, poulet, poule, coq, chapon, poularde, dinde, dindonneau, canard, canette,
  magret, oie, pintade, caille, pigeon, volaille, lapin, lievre, agneau, mouton, chevreau, cheval, sanglier, chevreuil, cerf, biche, gibier,
  jambon, jambonneau, lardon, lard, bacon, poitrine fumee, allumette fumee, pancetta, guanciale, coppa, speck, prosciutto, bresaola,
  mortadelle, salami, pepperoni, saucisse, saucisson, chipolata, merguez, chorizo, nduja, andouille, andouillette, boudin, cervelas,
  knack, francfort, rosette, rillette, terrine, pate campagne, pate croute, foie, foie gras, gesier, rognon, ris veau, tripe, langue boeuf, moelle,
  steak, entrecote, bavette, rumsteck, onglet, faux filet, tournedos, rosbif, paleron, macreuse, jarret, paupiette, escalope, aiguillette,
  cordon bleu, nugget, kebab, corned beef, viande grison, saindoux, bouillon poule, bouillon volaille, bouillon boeuf, fond veau, fond volaille`)

const FISH = phrases(`poisson, saumon, thon, cabillaud, morue, colin, lieu, merlu, merlan, eglefin, haddock, dorade, daurade, bar, loup mer, sole, limande,
  carrelet, fletan, turbot, lotte, raie, rouget, espadon, tilapia, panga, truite, brochet, perche, sandre, carpe, anguille, maquereau, sardine, hareng, anchois,
  bonite, surimi, crevette, gambas, langoustine, langouste, homard, crabe, tourteau, araignee mer, ecrevisse, moule, huitre, palourde, praire,
  bulot, bigorneau, petoncle, saint jacques, noix saint jacques, calamar, calmar, encornet, seiche, poulpe, fruit mer, tarama, caviar, oeuf lompe, oeuf lump,
  nuoc mam, sauce poisson, sauce huitre, worcestershire, dashi, fumet, bisque`)

const DAIRY = phrases(`lait, beurre, creme, chantilly, fromage, yaourt, yogourt, yogurt, skyr, petit suisse, faisselle, kefir, babeurre, lassi, ghee, whey, bechamel, mornay,
  mozzarella, mozza, burrata, stracciatella, parmesan, pecorino, grana, provolone, scamorza, gorgonzola, mascarpone, ricotta, gruyere, emmental, comte, beaufort,
  abondance, cantal, salers, cheddar, gouda, edam, mimolette, maasdam, leerdammer, reblochon, raclette, tomme, morbier, munster, maroille, epoisse, livarot, camembert, brie,
  coulommier, neufchatel, roquefort, fourme, bleu auvergne, bleu bresse, bleu gex, chevre, crottin, rocamadour, saint nectaire, saint marcellin, saint felicien, mont or,
  brousse, brocciu, feta, halloumi, paneer, boursin, kiri, vache rit, saint moret, st moret, philadelphia, cream cheese, tzatziki, pesto,
  chocolat blanc, chocolat lait, nutella, pate tartiner, dulce leche, glace vanille, glace chocolat, brioche, croissant, viennoiserie, quatre quart`)

/** Œuf, miel… : permis aux végétariens, pas aux vegans. */
const OTHER_ANIMAL = phrases(`oeuf, jaune oeuf, blanc oeuf, mayonnaise, miel, meringue, genoise, boudoir, biscuit cuillere, crepe, gaufre, pancake, madeleine, macaron, pate oeuf, tagliatelle fraiche`)
const GELATINE = phrases('gelatine, marshmallow, chamallow, guimauve, bonbon')

const GLUTEN = phrases(`gluten, farine, ble, froment, pain, baguette, mie, toast, ciabatta, focaccia, bagel, bun, burger, pita, naan, wrap, tortilla, fajita, semoule, chapelure, panure, panko,
  biscuit, biscotte, cracotte, cookie, speculoo, boudoir, madeleine, genoise, petit beurre, cracker, bretzel, gressin, gateau, orge, seigle, epeautre, kamut, petit epeautre, avoine, muesli, granola,
  pane, panee, fond tarte, boulgour, couscous, crouton, brioche, croissant, gaufre, crepe, pancake, pizza, ravioli, raviole, gnocchi, vermicelle, nouille, udon, ramen, spaghetti, tagliatelle, penne, macaroni,
  coquillette, fusilli, farfalle, linguine, lasagne, cannelloni, rigatoni, conchiglie, conchiglioni, tortellini, orecchiette, orzo, pate, feuille brick, brick, filo, crumble, seitan, malt, biere, sauce soja, bechamel, levain, roux, nugget, cordon bleu`)

/** Sans gluten malgré leur nom : effacés avant de chercher du gluten. */
const GLUTEN_FREE_NAMES = [
  / (?:farine|semoule|vermicelle|nouille|pate|galette|feuille|pain|flocon|creme|tortilla|fecule)(?: complet| complete)? (?:riz|mais|sarrasin|ble noir|chataigne|pois chiche|lentille|coco|amande|soja|quinoa|lupin|lin|manioc|tapioca|millet|teff|sorgho|patate douce)(?= )/g,
  / pate (?:amande|curry|miso|sesame|tomate|piment|arachide|cacahuete|pistache|datte|fruit|coing|tartiner|noisette|campagne)(?= )/g,
  / ble noir(?= )/g,
  / (?:ail|oignon) semoule(?= )/g,
]

const clean = (phrase: string, patterns: RegExp[]) =>
  patterns.reduce((text, pattern) => text.replace(pattern, ' '), phrase)

type Doubt = 'gluten' | 'lactose' | 'meat'

/** Produits transformés : ce qu'ils contiennent dépend de la marque. */
const PROCESSED: { names: string[]; doubts: Doubt[] }[] = [
  {
    // Charcuterie et viandes préparées : farine, lactose ou protéines de lait y sont courants.
    names: phrases(`charcuterie, jambon, jambonneau, lardon, bacon, poitrine fumee, allumette fumee, pancetta, guanciale, coppa, speck, prosciutto, bresaola,
      mortadelle, salami, pepperoni, saucisse, saucisson, chipolata, merguez, chorizo, nduja, andouille, andouillette, boudin, cervelas, knack, francfort,
      rosette, rillette, terrine, pate campagne, pate croute, pate foie, mousse foie, mousse canard, viande grison, corned beef, kebab, boulette, farce, paupiette,
      nugget, cordon bleu, blanc dinde, tranche blanc poulet, tranche poulet, tranche dinde, surimi, tarama`),
    doubts: ['gluten', 'lactose', 'meat'],
  },
  { names: phrases('bouillon, court bouillon, fond veau, fond volaille, fond brun, fumet, kub, viandox'), doubts: ['gluten', 'lactose', 'meat'] },
  {
    names: phrases('sauce, vinaigrette, aioli, rouille, bearnaise, hollandaise, barbecue, bolognaise, carbonara, tartinade'),
    doubts: ['gluten', 'lactose', 'meat'],
  },
  { names: phrases('mayonnaise, guacamole, houmous, caviar aubergine, pate tartiner, praline, pralin'), doubts: ['gluten', 'lactose'] },
  { names: phrases('ketchup, moutarde, harissa, sriracha, miso, gochujang, teriyaki, worcestershire, pesto'), doubts: ['gluten'] },
  { names: phrases('pate curry, tapenade'), doubts: ['gluten', 'meat'] },
  {
    names: phrases(`plat prepare, preparation, melange, soupe, potage, veloute, puree mousseline, puree instantanee, quiche, tarte, gratin, hachis, nem, samoussa,
      rouleau printemps, accra, beignet, falafel, ravioli, raviole, tortellini, cannelloni, pizza, chip`),
    doubts: ['gluten', 'lactose', 'meat'],
  },
  {
    names: phrases(`steak vegetal, steak soja, saucisse vegetale, saucisse soja, viande vegetale, hache vegetal, escalope vegetale, escalope soja, jambon vegetal,
      lardon vegetal, galette vegetale, galette soja, galette tofu`),
    doubts: ['gluten', 'lactose'],
  },
  {
    // Le beurre ou le lait y sont fréquents, pas systématiques.
    names: phrases(`pate brisee, pate sablee, pate feuilletee, pate pizza, pain mie, bun, burger, bagel, biscuit, cookie, speculoo, cracker, gateau, madeleine, genoise, boudoir,
      crumble, crouton, gnocchi, gaufre, crepe, pancake, muesli, granola, cereale, margarine, chocolat, caramel, sorbet, glace`),
    doubts: ['lactose'],
  },
  // Amidon de blé possible.
  { names: phrases('levure, poudre lever, cereale, bonbon, glace, chocolat, caramel, sucre vanille'), doubts: ['gluten'] },
]

/** Effacés avant de chercher un produit transformé. */
const NOT_PROCESSED = [
  / sucre glace(?= )/g,
  / levure (?:fraiche )?(?:boulanger|boulangere|fraiche)(?= )/g,
  // Trois listes la disent déjà : gluten certain, ni lait ni viande.
  / sauce soja(?= )/g,
]
/** Transformés, mais sans viande ni poisson. */
const MEATLESS = [/ (?:cube )?bouillon (?:cube )?legume(?= )/g, / sauce (?:tomate|pimentee|piquante)(?= )/g]

const KNOWN_WORDS = new Set([
  ...PLAIN_FOODS,
  ...[MEAT, FISH, DAIRY, OTHER_ANIMAL, GELATINE, GLUTEN, ...PROCESSED.map(({ names }) => names)]
    .flat()
    .flatMap((name) => name.split(' ')),
])

/** Un aliment connu, et aucun mot dont on ne sait rien. */
function isRecognized(ingredient: string): boolean {
  // « 1 œuf pour la dorure » : la fin dit à quoi il sert.
  const words = foodPhrase(ingredient.replace(/(\S)\s+pour\s.*$/i, '$1'))
    .replace(SPOON, '')
    .trim()
    .split(' ')
    .filter((word) => word.length > 2 && !/^\d/.test(word) && !isLinkWord(word))
  return (
    words.some((word) => KNOWN_WORDS.has(word)) &&
    words.every((word) => KNOWN_WORDS.has(word) || PLAIN_WORDS.has(word) || isDetailWord(word))
  )
}

const state = (isBad: boolean, isUncertain: boolean): DietStatus => (isBad ? 'no' : isUncertain ? 'check' : 'ok')

export function checkIngredient(ingredient: string): Record<DietKey, DietStatus> {
  // « sans » est un mot de liaison : on lit ces mentions sur le texte d'origine.
  const isLactoseFree = /sans lactose/i.test(ingredient)
  const isGlutenFree = /sans gluten/i.test(ingredient)
  const written = ingredient.replace(/sans (?:lactose|gluten|sucre|sel)/gi, ' ')
  const text = foodPhrase(written).replace(SPOON, '')
  const isPlantBased = / (?:vegan|vegetalien|vegetalienne) /.test(text)
  const animalText = clean(text, PLANT_NAMES)

  const flesh = !isPlantBased && [MEAT, FISH, GELATINE].some((names) => hasPhrase(animalText, names))
  const dairy = !isPlantBased && hasPhrase(animalText, DAIRY)
  const animal = dairy || (!isPlantBased && hasPhrase(animalText, OTHER_ANIMAL))
  const gluten = hasPhrase(clean(text, GLUTEN_FREE_NAMES), GLUTEN)

  const isUnknown = !isRecognized(written)
  const processed = clean(text, NOT_PROCESSED)
  const meatText = clean(processed, [...PLANT_NAMES, ...MEATLESS])
  const isDoubtful = (doubt: Doubt) =>
    isUnknown ||
    PROCESSED.some(({ names, doubts }) => doubts.includes(doubt) && hasPhrase(doubt === 'meat' ? meatText : processed, names))
  const milkDoubt = !isPlantBased && isDoubtful('lactose')
  const meatDoubt = !isPlantBased && isDoubtful('meat')

  return {
    vegetarian: state(flesh, meatDoubt),
    vegan: state(flesh || animal, meatDoubt || milkDoubt),
    glutenFree: isGlutenFree ? 'ok' : state(gluten, isDoubtful('gluten')),
    lactoseFree: isLactoseFree ? 'ok' : state(dairy, milkDoubt),
  }
}

export type DietCheck = {
  status: DietStatus
  /** Ingrédients à vérifier, tels qu'écrits. Vide si rien n'est noté dans la recette. */
  toCheck: string[]
}

/** La recette face à tous ces régimes à la fois. */
export function checkRecipe(recipe: Recipe, diets: DietKey[]): DietCheck {
  if (diets.length === 0) return { status: 'ok', toCheck: [] }
  const ingredients = recipe.ingredients.map((ingredient) => ingredient.trim()).filter(Boolean)
  // Sans ingrédients, on ne sait rien.
  if (ingredients.length === 0) return { status: 'check', toCheck: [] }

  const states = ingredients.map((ingredient) => {
    const known = checkIngredient(ingredient)
    return diets.map((diet) => known[diet])
  })
  if (states.some((state) => state.includes('no'))) return { status: 'no', toCheck: [] }
  const toCheck = [...new Set(ingredients.filter((_, index) => states[index].includes('check')))]
  return { status: toCheck.length > 0 ? 'check' : 'ok', toCheck }
}

/** Régimes que la recette respecte sans réserve : « à vérifier » n'en fait pas partie. */
export function getRecipeDiets(recipe: Recipe): RecipeDiets {
  const fits = (diet: DietKey) => checkRecipe(recipe, [diet]).status === 'ok'
  return {
    vegetarian: fits('vegetarian'),
    vegan: fits('vegan'),
    glutenFree: fits('glutenFree'),
    lactoseFree: fits('lactoseFree'),
  }
}

/** « À vérifier : 4 saucisses de Toulouse, 1 cube de bouillon ». */
export const describeToCheck = (toCheck: string[]) =>
  toCheck.length > 0 ? `À vérifier\u00a0: ${toCheck.join(', ')}` : 'À vérifier\u00a0: aucun ingrédient noté'

export const ALLERGY_NOTICE =
  'Estimation d’après les ingrédients saisis. En cas d’allergie ou d’intolérance, vérifiez toujours les étiquettes.'

/** Gluten et lactose touchent à la santé : l'avertissement s'affiche avec eux. */
export const needsAllergyNotice = (diets: DietKey[]) =>
  diets.includes('glutenFree') || diets.includes('lactoseFree')

export const DIET_OPTIONS: { key: DietKey; label: string; emoji: string }[] = [
  { key: 'vegetarian', label: 'Végétarien', emoji: '🥕' },
  { key: 'vegan', label: 'Vegan', emoji: '🌱' },
  { key: 'glutenFree', label: 'Sans gluten', emoji: '🌾' },
  { key: 'lactoseFree', label: 'Sans lactose', emoji: '🥛' },
]
