import type { ShoppingListItem } from '../services/shoppingList'
import { displayFractions, displayUnits } from './displayUnits'
import { foodPhrase, foodTokens, foodWords, genericFood, singularWord } from './foodWords'
import { adjustIngredientAgreement } from './ingredientScaling'
import { amountToBuy, describeUsed } from './purchaseRounding'

/**
 * « 6 œufs, 500 g pâtes, lait » : trois articles. La virgule d'un nombre
 * (« 1,5 l ») et ce qui est entre parenthèses ne séparent rien.
 */
export function splitShoppingInput(text: string): string[] {
  return text
    .split(/(?:[;\n]|,(?!\d)|(?<!\d),)(?![^(]*\))/)
    .map((item) => item.trim())
    .filter(Boolean)
}

// Agrégation de la liste de courses : normalisation des intitulés,
// parsing des quantités/unités, regroupement par rayon. Logique pure.

type ShoppingCategory = {
  label: string
  emoji: string
  terms: string[]
}

export type UnitKind = 'weight' | 'volume' | 'container' | 'piece'

export type QuantityInfo = {
  baseValue: number
  baseUnit: string
  unitKind: UnitKind
  singularUnit: string
  pluralUnit: string
  /** Nom simplifié (« creme fraiche »), pour comparer. */
  name: string
  /** Nombre tel qu'écrit, avant conversion de l'unité. */
  writtenValue: number
  /** Ce qui suit l'unité, tel qu'écrit (« de crème fraîche »). */
  writtenName: string
}

type ParsedShoppingItem = ShoppingListItem & {
  category: string
  categoryEmoji: string
  normalizedName: string
  quantityInfo: QuantityInfo | null
}

export type ShoppingLine = {
  key: string
  category: string
  categoryEmoji: string
  displayText: string
  checked: boolean
  items: ParsedShoppingItem[]
}

export type ShoppingSection = {
  category: string
  categoryEmoji: string
  lines: ShoppingLine[]
}

type UnitDefinition = {
  variants: string[]
  baseUnit: string
  multiplier: number
  singular: string
  plural: string
  kind: Exclude<UnitKind, 'piece'>
}

const FALLBACK_CATEGORY: ShoppingCategory = {
  label: 'Autres',
  emoji: '🛒',
  terms: [],
}

const terms = (list: string) =>
  list.trim().split(/\s+/).map((word) => (word.includes('_') ? word : singularWord(word)))

/** Rayon de chaque aliment (mots entiers, noms de `foodWords.ts`). */
const CATEGORIES: ShoppingCategory[] = [
  {
    label: 'Fruits et légumes',
    emoji: '🥦',
    terms: terms(`ail oignon echalote carotte tomate courgette aubergine poivron piment poireau champignon salade endive cresson concombre cornichon
      epinard brocoli chou chou_fleur chou_bruxelles chou_rave kale blette bette courge courgeon potiron potimarron butternut citrouille betterave navet panais rutabaga topinambour radis
      celeri fenouil artichaut asperge haricot_vert petit_pois feve pomme_terre patate_douce manioc legume crudite germe pousse avocat gingembre citronnelle
      pomme poire banane orange citron clementine mandarine pamplemousse pomelo fraise framboise myrtille mure cassis groseille cerise abricot peche nectarine
      brugnon prune mirabelle raisin ananas mangue papaye kiwi rhubarbe melon pasteque figue datte grenade litchi coing kaki fruit
      basilic persil coriandre menthe ciboulette aneth estragon cerfeuil sauge oseille herbe`),
  },
  {
    label: 'Viandes et poissons',
    emoji: '🥩',
    terms: terms(`viande boeuf veau porc agneau mouton steak bavette entrecote rumsteck roti poulet poule volaille dinde canard magret pintade caille lapin
      jambon jambonneau lardon lard bacon pancetta coppa speck bresaola chorizo salami saucisse saucisson chipolata merguez boudin andouillette rosette rillette terrine foie
      gesier charcuterie allumette escalope poisson lotte raie bar cabillaud morue haddock hareng surimi crevette gamba langoustine homard crabe moule huitre
      palourde saint_jacques calamar encornet seiche poulpe anchois oeuf_lompe`),
  },
  {
    label: 'Crèmerie',
    emoji: '🥛',
    terms: terms('lait beurre margarine creme chantilly fromage fromage_blanc fromage_frais yaourt faisselle kefir oeuf lait_soja lait_avoine lait_riz lait_noisette creme_soja creme_avoine yaourt_soja yaourt_coco  tofu'),
  },
  {
    label: 'Boulangerie',
    emoji: '🥖',
    terms: terms('pain baguette mie bagel bun brioche croissant viennoiserie toast pita naan wrap tortilla focaccia ciabatta biscotte crouton'),
  },
  {
    label: 'Épicerie salée',
    emoji: '🧂',
    terms: terms(`pate gnocchi ravioli vermicelle vermicelle_riz riz semoule semoule_mais boulgour quinoa couscous ble polenta sarrasin orge epeautre lentille pois_chiche pois_casse haricot haricot_rouge
      haricot_blanc mais olive capre conserve bouillon sauce sauce_soja sauce_tomate concentre_tomate nuoc_mam ketchup mayonnaise moutarde vinaigre huile sel poivre epice muscade
      paprika curry curcuma cumin piment_espelette ras safran cannelle girofle quatre_epices badiane cardamome thym laurier romarin origan marjolaine sarriette bouquet_garni
      farine farine_riz farine_mais farine_sarrasin farine_epeautre farine_pois_chiche farine_chataigne maizena fecule chapelure panure panko pate_brisee pate_feuilletee pate_sablee pate_filo pate_pizza pate_pain pate_curry miso
      lait_coco creme_coco tahini wasabi gari algue nori seitan soja chip cracker pesto thon sardine maquereau tapenade houmou beurre_cacahuete creme_balsamique`),
  },
  {
    label: 'Épicerie sucrée',
    emoji: '🍫',
    terms: terms(`sucre miel sirop confiture compote chocolat cacao pepite pate_tartiner nutella biscuit speculoo cookie boudoir madeleine gateau caramel bonbon chamallow
      vanille levure levure_chimique bicarbonate gelatine agar colorant arome extrait fleur_oranger noix noisette amande pecan cajou pistache cacahuete pignon coco graine
      sesame chia lin tournesol avoine flocon flocon_avoine muesli granola cereale pate_amande creme_marron marron chataigne pruneau raisin_sec cranberry meringue praline lait_amande creme_amande creme_cassis farine_coco farine_amande`),
  },
  {
    label: 'Surgelés',
    emoji: '❄️',
    terms: terms('surgele glace sorbet glacon'),
  },
  {
    label: 'Boissons',
    emoji: '🥤',
    terms: terms('eau cafe the tisane infusion jus coca soda limonade schweppes vin biere cidre champagne rhum cognac porto liqueur boisson'),
  },
  {
    label: 'Maison et hygiène',
    emoji: '🧽',
    terms: terms(`papier essuie sopalin mouchoir lessive adoucissant eponge liquide_vaisselle vaisselle nettoyant javel poubelle aluminium
      cellophane savon shampoing shampooing dentifrice deodorant coton couche croquette litiere pile ampoule allume bougie`),
  },
  FALLBACK_CATEGORY,
]

/** Aliment → rayon. */
const CATEGORY_OF = new Map(
  CATEGORIES.flatMap((category) => category.terms.map((term) => [term, category] as const)),
)

/** Aliment que la liste de courses sait ranger dans un rayon. */
export const isKnownFood = (token: string) => CATEGORY_OF.has(token) || CATEGORY_OF.has(genericFood(token))

const UNIT_DEFINITIONS: UnitDefinition[] = [
  {
    variants: ['kg', 'kilo', 'kilos'],
    baseUnit: 'g',
    multiplier: 1000,
    singular: 'kg',
    plural: 'kg',
    kind: 'weight',
  },
  {
    variants: ['g', 'gr', 'gramme', 'grammes'],
    baseUnit: 'g',
    multiplier: 1,
    singular: 'g',
    plural: 'g',
    kind: 'weight',
  },
  {
    variants: ['l', 'litre', 'litres'],
    baseUnit: 'ml',
    multiplier: 1000,
    singular: 'l',
    plural: 'l',
    kind: 'volume',
  },
  {
    variants: ['dl'],
    baseUnit: 'ml',
    multiplier: 100,
    singular: 'dl',
    plural: 'dl',
    kind: 'volume',
  },
  {
    variants: ['mg'],
    baseUnit: 'g',
    multiplier: 0.001,
    singular: 'mg',
    plural: 'mg',
    kind: 'weight',
  },
  {
    variants: ['cl'],
    baseUnit: 'ml',
    multiplier: 10,
    singular: 'cl',
    plural: 'cl',
    kind: 'volume',
  },
  {
    variants: ['ml'],
    baseUnit: 'ml',
    multiplier: 1,
    singular: 'ml',
    plural: 'ml',
    kind: 'volume',
  },
  {
    variants: ['cuillere a soupe', 'cuillere soupe', 'cuill a soupe', 'c a soupe', 'c a s', 'c soupe', 'cas', 'cs'],
    baseUnit: 'cuillere-a-soupe',
    multiplier: 1,
    singular: 'cuillère à soupe',
    plural: 'cuillères à soupe',
    kind: 'container',
  },
  {
    variants: ['cuillere a cafe', 'cuillere cafe', 'cuill a cafe', 'c a cafe', 'c a c', 'c cafe', 'cac', 'cc'],
    baseUnit: 'cuillere-a-cafe',
    multiplier: 1,
    singular: 'cuillère à café',
    plural: 'cuillères à café',
    kind: 'container',
  },
  {
    variants: ['tranche', 'tranches'],
    baseUnit: 'tranche',
    multiplier: 1,
    singular: 'tranche',
    plural: 'tranches',
    kind: 'container',
  },
  {
    variants: ['boite', 'boites'],
    baseUnit: 'boite',
    multiplier: 1,
    singular: 'boîte',
    plural: 'boîtes',
    kind: 'container',
  },
  {
    variants: ['sachet', 'sachets'],
    baseUnit: 'sachet',
    multiplier: 1,
    singular: 'sachet',
    plural: 'sachets',
    kind: 'container',
  },
  {
    variants: ['verre', 'verres'],
    baseUnit: 'verre',
    multiplier: 1,
    singular: 'verre',
    plural: 'verres',
    kind: 'container',
  },
  {
    variants: ['pincee', 'pincees'],
    baseUnit: 'pincee',
    multiplier: 1,
    singular: 'pincée',
    plural: 'pincées',
    kind: 'container',
  },
  {
    variants: ['gousse', 'gousses'],
    baseUnit: 'gousse',
    multiplier: 1,
    singular: 'gousse',
    plural: 'gousses',
    kind: 'container',
  },
  ...(
    [
      ['feuille', 'feuilles'],
      ['brin', 'brins'],
      ['branche', 'branches'],
      ['botte', 'bottes'],
      ['bouquet', 'bouquets'],
      ['poignée', 'poignées'],
      ['pot', 'pots'],
      ['bocal', 'bocaux'],
      ['conserve', 'conserves'],
      ['brique', 'briques'],
      ['cube', 'cubes'],
      ['boule', 'boules'],
      ['bol', 'bols'],
      ['tasse', 'tasses'],
      ['paquet', 'paquets'],
      ['barquette', 'barquettes'],
      ['bouteille', 'bouteilles'],
      ['rouleau', 'rouleaux'],
      ['goutte', 'gouttes'],
    ] as const
  ).map(([singular, plural]): UnitDefinition => ({
    variants: [singular, plural].map((word) => word.replace('é', 'e')),
    baseUnit: singular.replace('é', 'e'),
    multiplier: 1,
    singular,
    plural,
    kind: 'container',
  })),
]

const STOP_WORDS = [
  'de',
  'du',
  'des',
  'd',
  'la',
  'le',
  'les',
  'un',
  'une',
  'a',
  'au',
  'aux',
  'et',
  'en',
  'avec',
  'pour',
]

const UNIT_WORDS = [
  'g',
  'gr',
  'gramme',
  'grammes',
  'kg',
  'kilo',
  'kilos',
  'ml',
  'cl',
  'l',
  'litre',
  'litres',
  'cuillere',
  'cuilleres',
  'cafe',
  'soupe',
  'cas',
  'cac',
  'pincee',
  'pincees',
  'tranche',
  'tranches',
  'boite',
  'boites',
  'sachet',
  'sachets',
  'verre',
  'verres',
  'gousse',
  'gousses',
  'boule',
  'boules',
]

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, ' ')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function normalizeForQuantity(value: string) {
  return value
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, ' ')
    .replace(/[^a-z0-9\s,./-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function singularizeText(value: string) {
  return value
    .split(' ')
    .map((word) => {
      if (word.length > 3 && /[sx]$/.test(word)) {
        return word.slice(0, -1)
      }

      return word
    })
    .join(' ')
}

function cleanIngredientName(value: string) {
  const normalizedValue = normalizeText(value)

  const words = normalizedValue.split(' ').filter((word) => {
    if (!word) return false
    if (/^\d+([.,]\d+)?$/.test(word)) return false
    if (UNIT_WORDS.includes(word)) return false
    if (STOP_WORDS.includes(word)) return false

    return true
  })

  return singularizeText(words.join(' '))
}

/** Nom de l'article sans sa quantité : « 6 œufs » et « 12 œufs » sont le même achat. */
export function shoppingItemName(text: string): string {
  const name = cleanIngredientName(text) || normalizeText(text)
  return parseQuantityInfo(text, name)?.name ?? name
}

export function capitalize(value: string) {
  if (!value) return value

  return value.charAt(0).toUpperCase() + value.slice(1)
}

function getCategoryForItem(value: string): ShoppingCategory {
  if (/ surgele /.test(foodPhrase(value))) return CATEGORY_OF.get('surgele') ?? FALLBACK_CATEGORY

  // « papier cuisson », « jus de citron » : ces mots passent avant l'aliment.
  const first = foodWords(value).find((word) => !/^\d/.test(word) && !UNIT_WORDS.includes(word))
  if (first === 'jus' && !/^\s*\d+([.,]\d+)?\s*c/i.test(value)) return CATEGORY_OF.get('jus') ?? FALLBACK_CATEGORY

  for (const token of foodTokens(value)) {
    const category = CATEGORY_OF.get(token) ?? CATEGORY_OF.get(genericFood(token))
    if (category) return category
  }
  return FALLBACK_CATEGORY
}

const FRACTIONS: Record<string, string> = {
  '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅕': '1/5', '⅛': '1/8',
}

function numberOf(text: string): number {
  const [top, bottom] = text.split('/')
  return bottom ? Number(top) / Number(bottom) : Number(text.replace(',', '.'))
}

// « 2 », « 1,5 », « 1/2 », « 1 1/2 », et la borne haute de « 2 à 3 », « 2-3 ».
const NUMBER = '\\d+\\s*\\/\\s*\\d+|\\d+(?:[.,]\\d+)?'
const LEADING_QUANTITY = new RegExp(
  `^(?:(?:environ|env|a peu pres|quelque)\\.? )?(?:(\\d+) (?=\\d+\\/\\d))?(${NUMBER})(?:\\s*(?:-|a|ou)\\s*(${NUMBER}))?\\s*(.*)$`,
)

const UNITS_BY_VARIANT = UNIT_DEFINITIONS.flatMap((unit) =>
  unit.variants.map((variant) => ({ unit, variant })),
).sort((first, second) => second.variant.length - first.variant.length)

/** Les `count` derniers mots du texte d'origine, avec leurs accents. */
function writtenTail(value: string, tail: string): string {
  let kept = value.trim()
  // On enlève les premiers caractères tant que le reste contient encore `tail`.
  while (kept) {
    const next = kept.slice(1)
    if (normalizeForQuantity(next).length < tail.length) break
    kept = next
  }
  return normalizeForQuantity(kept) === tail ? kept.trim() : tail
}

export function parseQuantityInfo(
  value: string,
  fallbackName: string,
): QuantityInfo | null {
  const readable = value.replace(/(\d?)\s*([½⅓⅔¼¾⅕⅛])/g, (_, whole: string, sign: string) =>
    whole ? `${whole} ${FRACTIONS[sign]}` : FRACTIONS[sign],
  )
  // « Farine : 200 g » : la quantité est à la fin.
  const trailing = readable.match(/^([^\d]+?)\s*[:(-]?\s*(\d+(?:[.,]\d+)?\s*(?:g|gr|kg|ml|cl|dl|l))\s*\)?$/i)
  const text = trailing ? `${trailing[2]} ${trailing[1]}` : readable

  const match = normalizeForQuantity(text).match(LEADING_QUANTITY)
  if (!match) return null

  const quantity = (match[1] ? Number(match[1]) : 0) + numberOf(match[3] ?? match[2])
  if (!Number.isFinite(quantity) || quantity <= 0) return null

  // « c. à soupe » se lit comme « c à soupe ».
  const rest = match[4].replace(/\b([a-z]{1,5})\.\s*/g, '$1 ').replace(/^cuill(?:eree?s?|eres)\b/, 'cuillere').trim()
  const found = UNITS_BY_VARIANT.find(({ variant }) => {
    const after = rest.slice(variant.length)
    return rest.startsWith(variant) && (after === '' || after.startsWith(' '))
  })

  // « 80 de beurre » : personne n'achète 80 beurres, l'unité oubliée est le gramme.
  const isForgottenGram = !found && quantity >= 10 && /^d(?:e|u|es)? /.test(rest)
  const unit = found?.unit ?? (isForgottenGram ? UNIT_DEFINITIONS.find(({ singular }) => singular === 'g') : undefined)
  const after = (found ? rest.slice(found.variant.length) : rest).trim()

  return {
    baseValue: quantity * (unit?.multiplier ?? 1),
    baseUnit: unit?.baseUnit ?? 'piece',
    unitKind: unit?.kind ?? 'piece',
    singularUnit: unit?.singular ?? '',
    pluralUnit: unit?.plural ?? '',
    name: cleanIngredientName(after) || fallbackName,
    writtenValue: quantity,
    writtenName: after ? writtenTail(text, after) : '',
  }
}

function parseShoppingItem(item: ShoppingListItem): ParsedShoppingItem {
  const category = getCategoryForItem(item.text)
  const normalizedName = cleanIngredientName(item.text) || normalizeText(item.text)
  const quantityInfo = parseQuantityInfo(item.text, normalizedName)

  return {
    ...item,
    category: category.label,
    categoryEmoji: category.emoji,
    normalizedName: quantityInfo?.name ?? normalizedName,
    quantityInfo,
  }
}

function formatNumber(value: number) {
  const roundedValue = Math.round(value * 100) / 100

  return String(roundedValue).replace('.', ',')
}

function formatQuantityLabel(totalBaseValue: number, quantityInfo: QuantityInfo) {
  if (quantityInfo.unitKind === 'weight') {
    if (totalBaseValue >= 1000) {
      return `${formatNumber(totalBaseValue / 1000)} kg`
    }

    return `${formatNumber(totalBaseValue)} g`
  }

  if (quantityInfo.unitKind === 'volume') {
    if (totalBaseValue >= 1000) {
      return `${formatNumber(totalBaseValue / 1000)} l`
    }

    return `${formatNumber(totalBaseValue)} ml`
  }

  if (quantityInfo.unitKind === 'container') {
    const unit =
      totalBaseValue >= 2 ? quantityInfo.pluralUnit : quantityInfo.singularUnit

    return `${formatNumber(totalBaseValue)} ${unit}`
  }

  return formatNumber(totalBaseValue)
}

/** Accorde « courgette », « poireau » ou « pavé de saumon » quand `adjustIngredientAgreement` ne connaît pas le mot. */
function agreeName(count: number, name: string) {
  const known = adjustIngredientAgreement(count, ` ${name}`).slice(1)
  const [, word = '', rest = ''] = /^(\p{L}+)($| (?:de|du|d['’]|à|au|aux)[ \p{L}].*)/u.exec(known) ?? []
  if (known !== name || !word) return known
  const [single] = foodWords(word)
  const isPlural = single !== normalizeText(word)
  if (count < 2) return isPlural ? word.slice(0, -1) + rest : known
  return isPlural || /[sxz]$/i.test(word) ? known : `${word}${/eau$|eu$/i.test(word) ? 'x' : 's'}${rest}`
}

/** Ce qu'il faut acheter quand une recette demande un demi-oignon ou 133 g ; `null` si la quantité convient déjà. */
function getPurchaseText(items: ParsedShoppingItem[]): string | null {
  const info = items[0].quantityInfo
  // Un article tapé à la main est déjà la quantité voulue.
  if (!info || items.every((item) => item.recipeId === null)) return null

  const total = items.reduce((sum, item) => sum + (item.quantityInfo?.baseValue ?? 0), 0)
  const { unitKind, baseUnit, writtenName: name } = info
  const isKnown = foodTokens(name).some(isKnownFood)
  const count = amountToBuy({ total, unitKind, baseUnit, name, isKnownFood: isKnown })
  if (Math.abs(count - total) < 0.001) return null

  const link = !name || /^d(?:e |u |es |['’])/i.test(name) ? '' : /^[aeiouyhéèêœ]/i.test(name) ? 'd’' : 'de '
  if (unitKind === 'weight' || unitKind === 'volume') {
    // Une seule ligne garde son unité : « 7 cl », pas « 70 ml ».
    const size = info.baseValue / info.writtenValue
    const label =
      items.length === 1 && count / size < 1000
        ? `${formatNumber(count / size)}\u00a0${info.singularUnit}`
        : formatQuantityLabel(count, info)
    return `${label} ${link}${name}`.trim()
  }

  const used = describeUsed(total)
  const bought =
    unitKind === 'piece' ? `${count} ${agreeName(count, name)}` : `${formatQuantityLabel(count, info)} ${link}${name}`.trim()
  return used ? `${bought} (il en faut ${used})` : bought
}

/** Une seule ligne : le texte d'origine. Plusieurs : on additionne. */
function getLineDisplayText(items: ParsedShoppingItem[]) {
  const [first] = items
  const purchase = getPurchaseText(items)
  if (purchase) return purchase

  const text = capitalize(displayUnits(first.text.trim()))
  if (items.length === 1) return text

  if (!first.quantityInfo) return `${text} ×${items.length}`

  const total = items.reduce((sum, item) => sum + (item.quantityInfo?.baseValue ?? 0), 0)
  const { writtenName, unitKind } = first.quantityInfo
  const label = formatQuantityLabel(total, first.quantityInfo)

  if (unitKind === 'piece') {
    // Accorde le nom (« 1 oignon » + « 2 oignons » = « 3 oignons »).
    const plural = items.find((item) => (item.quantityInfo?.writtenValue ?? 0) > 1)?.quantityInfo
    const name = plural?.writtenName ?? writtenName
    // Le pluriel commence à deux : « 1 1/2 oignon ».
    return `${label}${adjustIngredientAgreement(total < 2 ? 1 : total, ` ${name}`)}`
  }

  const link = /^d(?:e |u |es |['’])/i.test(writtenName) ? '' : /^[aeiouyhéèêœ]/i.test(writtenName) ? 'd’' : 'de '
  return `${label} ${link}${writtenName}`.trim()
}

function getLineKey(item: ParsedShoppingItem) {
  const checkedKey = item.checked ? 'checked' : 'active'
  const quantityKey = item.quantityInfo?.baseUnit ?? 'simple'

  return `${checkedKey}-${item.category}-${item.normalizedName}-${quantityKey}`
}

export function buildShoppingLines(items: ShoppingListItem[]) {
  const linesByKey = new Map<string, ParsedShoppingItem[]>()

  items.map(parseShoppingItem).forEach((parsedItem) => {
    const key = getLineKey(parsedItem)
    const currentItems = linesByKey.get(key) ?? []

    linesByKey.set(key, [...currentItems, parsedItem])
  })

  return Array.from(linesByKey.entries())
    .flatMap(([key, parsedItems]) => {
      const firstItem = parsedItems[0]

      if (!firstItem) {
        return []
      }

      return [
        {
          key,
          category: firstItem.category,
          categoryEmoji: firstItem.categoryEmoji,
          displayText: displayFractions(getLineDisplayText(parsedItems)),
          checked: firstItem.checked,
          items: parsedItems,
        },
      ]
    })
    .sort((firstLine, secondLine) => {
      const firstCategoryIndex = CATEGORIES.findIndex(
        (category) => category.label === firstLine.category,
      )

      const secondCategoryIndex = CATEGORIES.findIndex(
        (category) => category.label === secondLine.category,
      )

      if (firstCategoryIndex !== secondCategoryIndex) {
        return firstCategoryIndex - secondCategoryIndex
      }

      return firstLine.displayText.localeCompare(secondLine.displayText, 'fr')
    })
}

export function groupLinesByCategory(lines: ShoppingLine[]) {
  const sectionsByCategory = new Map<string, ShoppingSection>()

  lines.forEach((line) => {
    const currentSection = sectionsByCategory.get(line.category)

    if (currentSection) {
      currentSection.lines.push(line)
      return
    }

    sectionsByCategory.set(line.category, {
      category: line.category,
      categoryEmoji: line.categoryEmoji,
      lines: [line],
    })
  })

  return Array.from(sectionsByCategory.values())
}

export function getCurrentDateLabel() {
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date())
}
