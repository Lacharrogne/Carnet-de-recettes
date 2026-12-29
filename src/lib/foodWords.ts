/**
 * Comprendre un ingrédient écrit librement (« 150 g de crème fraîche »).
 *
 * Tout se compare **mot entier par mot entier**, au singulier et sans accents.
 * Chercher des bouts de texte donnait « lait » dans « laitue », « ail » dans
 * « volaille » ou « moule » dans « semoule ». Recherche, régimes, frigo, rayons
 * et préparation groupée passent par ici.
 */

export function normalizeFood(text: string): string {
  return text
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

// Ces mots finissent par « s » ou « x » au singulier aussi.
const INVARIABLE = new Set('mais pois noix radis ananas cassis anchois panais couscous houmous brebis gras frais epais jus'.split(' '))

export function singularWord(word: string): string {
  if (INVARIABLE.has(word)) return word
  return word.length > 3 && /[sx]$/.test(word) ? word.slice(0, -1) : word
}

export function foodWords(text: string): string[] {
  return normalizeFood(text).split(' ').filter(Boolean).map(singularWord)
}

/** Mots de liaison : ils ne disent rien de l'aliment. */
const LINK_WORDS = new Set(
  foodWords('d l s de du des la le les un une et ou a au aux en avec pour par sur sans ce votre vos son'),
)

export const isLinkWord = (word: string) => LINK_WORDS.has(word)

/** Texte prêt pour chercher une expression entière : « ␣creme coco␣ ». */
export function foodPhrase(text: string): string {
  return ` ${foodWords(text).filter((word) => !LINK_WORDS.has(word)).join(' ')} `
}

export function hasPhrase(phrase: string, wanted: Iterable<string>): boolean {
  for (const item of wanted) if (phrase.includes(` ${item} `)) return true
  return false
}

/** « pain, blé, lait de coco » → expressions comparables. */
export const phrases = (list: string) =>
  list.split(',').map((item) => foodPhrase(item).trim()).filter(Boolean)

/** « cuillère à soupe », « c. à café » : une mesure, pas un aliment. */
export const SPOON = / (?:cuilleree?|cuill|c) (?:cafe|the|soupe|dessert)(?= )/

/** Quantités, contenants, coupes et adjectifs : pas l'aliment lui-même. */
const DETAIL_WORDS = new Set(
  foodWords(`
    g gr gramme kg kilo mg l litre dl cl ml cuillere cuilleree cuill cas cac cs cc c soupe
    pincee sachet boite conserve bocal pot tranche verre tasse bol gousse brin feuille botte bouquet
    poignee cube boule morceau filet blanc escalope cuisse aile pave darne dos coeur tete branche
    jus zeste copeau rondelle lamelle batonnet lardee goutte trait peu quelque environ facultatif
    gros grosse petit petite moyen moyenne grand grande demi quart frais fraiche seche sec surgele congele
    rape hache cisele coupe emince concasse mixe battu fondu mou ramolli tiede chaud froid cuit cru precuit
    fume roti grille grillee confit entier entiere demi ecreme liquide epaisse epais allege leger legere fine fin
    noir noire rouge vert verte jaune rose blanche brun brune bio nature naturel maison type facon marque choix
    poudre moulu moulue doux douce fort extra pur pure facile bon bonne qualite selon gout autre choix reste
    denoyaute denoyautee pele pelee epluche epluchee lave lavee moelleux special complet complete
  `).flatMap((word) => [word, `${word}e`]),
)
// « frais » + e : la fraise est bien un aliment.
DETAIL_WORDS.delete('fraise')

export const isDetailWord = (word: string) => DETAIL_WORDS.has(word)

/** Aliments en plusieurs mots, et ceux qui avalent la suite (« vinaigre de riz »). */
const COMPOUNDS: [phrase: string, token: string][] = (
  [
    ['pomme terre', 'pomme_terre'],
    ['patate douce', 'patate_douce'],
    ['patate', 'pomme_terre'],
    ['grenaille', 'pomme_terre'],
    ['noix coco', 'coco'],
    ['noix cajou', 'cajou'],
    ['noix muscade', 'muscade'],
    ['noix pecan', 'pecan'],
    ['noix saint jacques', 'saint_jacques'],
    ['coquille saint jacques', 'saint_jacques'],
    ['petit pois', 'petit_pois'],
    ['pois chiche', 'pois_chiche'],
    ['pois casse', 'pois_casse'],
    ['haricot vert', 'haricot_vert'],
    ['haricot beurre', 'haricot_vert'],
    ['haricot rouge', 'haricot_rouge'],
    ['haricot blanc', 'haricot_blanc'],
    ['haricot noir', 'haricot_rouge'],
    ['chou fleur', 'chou_fleur'],
    ['chou bruxelles', 'chou_bruxelles'],
    ['chou rave', 'chou_rave'],
    ['tomate cerise', 'tomate'],
    ['tomate coeur boeuf', 'tomate'],
    ['coeur boeuf', 'tomate'],
    ['concentre tomate', 'concentre_tomate'],
    ['sauce tomate', 'sauce_tomate'],
    ['coulis tomate', 'sauce_tomate'],
    ['puree tomate', 'sauce_tomate'],
    ['pulpe tomate', 'sauce_tomate'],
    ['sauce soja', 'sauce_soja'],
    ['sauce poisson', 'nuoc_mam'],
    ['nuoc mam', 'nuoc_mam'],
    ['pied mouton', 'champignon'],
    ['fromage frais', 'fromage_frais'],
    ['fromage blanc', 'fromage_blanc'],
    ['petit suisse', 'fromage_blanc'],
    ['saint moret', 'fromage_frais'],
    ['st moret', 'fromage_frais'],
    ['cream cheese', 'fromage_frais'],
    ['pate brisee', 'pate_brisee'],
    ['pate feuilletee', 'pate_feuilletee'],
    ['pate sablee', 'pate_sablee'],
    ['pate filo', 'pate_filo'],
    ['pate pizza', 'pate_pizza'],
    ['pate pain', 'pate_pain'],
    ['pate amande', 'pate_amande'],
    ['pate curry', 'pate_curry'],
    ['pate miso', 'miso'],
    ['pate tartiner', 'pate_tartiner'],
    ['steak hache', 'viande'],
    ['sucre glace', 'sucre_glace'],
    ['sucre vanille', 'sucre_vanille'],
    ['levure chimique', 'levure_chimique'],
    ['bicarbonate soude', 'bicarbonate'],
    ['fleur sel', 'sel'],
    ['gros sel', 'sel'],
    ['quatre epice', 'quatre_epices'],
    ['4 epice', 'quatre_epices'],
    ['fleur oranger', 'fleur_oranger'],
    ['piment espelette', 'piment_espelette'],
    ['filet mignon', 'porc'],
    ['bouquet garni', 'bouquet_garni'],
    ['raisin sec', 'raisin_sec'],
    ['oeuf lompe', 'oeuf_lompe'],
    ['oeuf lump', 'oeuf_lompe'],
    ['creme anglaise', 'creme'],
    ['aile raie', 'raie'],
  ] as [string, string][]
).map(([phrase, token]) => [foodPhrase(phrase).trim(), token])

/** Le premier mot dit tout : « huile d'olive » est une huile, pas des olives. */
const ABSORBING = new Set(['vinaigre', 'huile', 'bouillon', 'sirop', 'arome', 'extrait', 'chocolat', 'confiture', 'compote', 'liqueur', 'sauce'])

/** Ces aliments changent de nature selon ce qui suit (« lait de coco »). */
const PLANT_SOURCES = ['coco', 'amande', 'soja', 'avoine', 'riz', 'noisette', 'cajou', 'cacahuete', 'arachide', 'chanvre', 'epeautre', 'sesame', 'sarrasin', 'pois_chiche', 'mais', 'chataigne', 'marron', 'cassis', 'balsamique', 'cacao', 'karite']
const VARIABLE = new Set(['lait', 'beurre', 'creme', 'farine', 'yaourt', 'semoule', 'vermicelle', 'galette', 'flocon'])

const FAMILIES: Record<string, string[]> = {
  fromage: foodWords('emmental gruyere mozzarella mozza cheddar comte parmesan feta chevre roquefort ricotta reblochon raclette camembert brie gorgonzola cantal beaufort tomme mimolette gouda halloumi pecorino burrata mascarpone boursin').concat('fromage_frais', 'fromage_blanc'),
  pate: foodWords('spaghetti tagliatelle penne coquillette macaroni fusilli farfalle linguine rigatoni nouille lasagne'),
  viande: foodWords('boeuf veau porc agneau steak'),
  salade: foodWords('laitue sucrine roquette mache batavia romaine mesclun frisee scarole'),
  champignon: foodWords('girolle cepe morille pleurote shiitake chanterelle'),
  poisson: foodWords('saumon thon cabillaud truite colin sardine maquereau merlu dorade lieu sole'),
  jambon: foodWords('prosciutto'),
  oignon: foodWords('cebette'),
  yaourt: foodWords('skyr yogourt'),
  sucre: ['cassonade', 'sucre_glace', 'sucre_vanille', 'vergeoise'],
  farine: ['farine_sarrasin', 'farine_riz', 'farine_mais', 'farine_chataigne', 'farine_pois_chiche', 'farine_epeautre'],
}

const GENERIC_OF = new Map(
  Object.entries(FAMILIES).flatMap(([generic, items]) => items.map((item) => [item, generic] as const)),
)

/**
 * Les aliments cités, dans l'ordre : « Skyr ou fromage blanc » →
 * `skyr`, `fromage_blanc`. Le premier est l'aliment principal.
 */
export const foodTokens = (ingredient: string): string[] => readTokens(ingredient, [])

/** Pareil, en gardant aussi entiers ces noms composés (écrits comme `foodPhrase`). */
export function readTokens(ingredient: string, products: string[]): string[] {
  let phrase = foodPhrase(ingredient.replace(/\bmie de pain\b/i, 'chapelure'))
    // « au naturel », « à l'huile » : façon dont l'aliment est conservé.
    .replace(/ (thon|sardine|maquereau|anchoi|tomate sechee) huile (olive )?/, ' $1 ')
    // « cuillère à café de… » : ce n'est pas du café.
    .replace(SPOON, '')
    .replace(/ (?:noix|noisette) (?=beurre )/, ' ')
  for (const product of products) phrase = phrase.replaceAll(` ${product} `, ` ${product.replaceAll(' ', '_')} `)
  for (const [compound, token] of COMPOUNDS) phrase = phrase.replaceAll(` ${compound} `, ` ${token} `)

  const words = phrase.trim().split(' ').filter((word) => word && !/^\d/.test(word))
  const tokens: string[] = []
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index]
    if (DETAIL_WORDS.has(word)) continue
    if (ABSORBING.has(word)) {
      tokens.push(word)
      break
    }
    if (VARIABLE.has(word) && PLANT_SOURCES.includes(words[index + 1])) {
      tokens.push(`${word}_${words[index + 1]}`)
      index += 1
      continue
    }
    tokens.push(word)
  }
  return [...new Set(tokens)]
}

/** Famille d'un aliment (« mozzarella » → « fromage »), ou lui-même. */
export const genericFood = (token: string) => GENERIC_OF.get(token) ?? token

/** Toujours à la maison : ni « à acheter », ni « il manque ». */
const BASICS = new Set(['sel', 'poivre', 'eau', 'glacon', 'fleur_sel'])

export function isBasicIngredient(ingredient: string): boolean {
  const tokens = foodTokens(ingredient)
  return tokens.length > 0 && tokens.every((token) => BASICS.has(token))
}

/** « 1,5 litre d'eau », « glaçons » ; pas l'eau gazeuse ni l'eau de coco. */
export function isTapWater(ingredient: string): boolean {
  const tokens = foodTokens(ingredient)
  return tokens.length === 1 && (tokens[0] === 'eau' || tokens[0] === 'glacon')
}

/** Aliment utile à comparer entre deux recettes, avec son nom lisible. */
export function mainFood(ingredient: string): { token: string; label: string } | null {
  const token = foodTokens(ingredient).find((item) => !BASICS.has(item))
  if (!token) return null
  const parts = token.split('_')
  const words = ingredient.split(/[^\p{L}]+/u).filter(Boolean)
  // On reprend le mot tel qu'écrit, avec ses accents.
  const start = words.findIndex((word) => foodWords(word)[0] === parts[0])
  const last = parts[parts.length - 1]
  const end = words.findIndex((word, index) => index >= start && foodWords(word)[0] === last)
  const label = start < 0 ? parts.join(' ') : words.slice(start, Math.max(start, end) + 1).join(' ')
  return { token, label: label.toLowerCase() }
}
