import { foodPhrase, hasPhrase, phrases } from './foodWords'
import type { Recipe } from '../types/recipe'

/**
 * Déduit les « régimes » d'une recette à partir de ses ingrédients. C'est une
 * ESTIMATION, pratique pour filtrer, à ne pas prendre pour une garantie
 * (surtout en cas d'allergie). Dans le doute, on écarte.
 *
 * - vegetarian  : ni viande, ni poisson, ni gélatine.
 * - vegan       : aucun produit animal (viande, œuf, laitage, miel…).
 * - glutenFree  : aucun ingrédient à gluten connu (blé, pâtes, pain…).
 * - lactoseFree : aucun produit laitier.
 */
export type DietKey = 'vegetarian' | 'vegan' | 'glutenFree' | 'lactoseFree'

export type RecipeDiets = Record<DietKey, boolean>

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
  boulgour, couscous, crouton, brioche, croissant, gaufre, crepe, pancake, pizza, ravioli, raviole, gnocchi, vermicelle, nouille, udon, ramen, spaghetti, tagliatelle, penne, macaroni,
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

const NOTHING_KNOWN: RecipeDiets = {
  vegetarian: false,
  vegan: false,
  glutenFree: false,
  lactoseFree: false,
}

export function getRecipeDiets(recipe: Recipe): RecipeDiets {
  const ingredients = recipe.ingredients.filter((ingredient) => ingredient.trim())
  // Sans ingrédients, on ne sait rien : la recette n'entre dans aucun régime.
  if (ingredients.length === 0) return NOTHING_KNOWN

  let flesh = false
  let animal = false
  let dairy = false
  let gluten = false

  for (const ingredient of ingredients) {
    // « sans » est un mot de liaison : on lit ces mentions sur le texte d'origine.
    const isLactoseFree = /sans lactose/i.test(ingredient)
    const isGlutenFree = /sans gluten/i.test(ingredient)
    const text = foodPhrase(ingredient.replace(/sans (?:lactose|gluten|sucre|sel)/gi, ' '))
    const isPlantBased = / (?:vegan|vegetalien|vegetalienne) /.test(text)
    const animalText = clean(text, PLANT_NAMES)

    if (!isPlantBased) {
      if (hasPhrase(animalText, MEAT) || hasPhrase(animalText, FISH) || hasPhrase(animalText, GELATINE)) flesh = true
      if (hasPhrase(animalText, OTHER_ANIMAL)) animal = true
      if (hasPhrase(animalText, DAIRY)) {
        animal = true
        if (!isLactoseFree) dairy = true
      }
    }
    if (!isGlutenFree && hasPhrase(clean(text, GLUTEN_FREE_NAMES), GLUTEN)) gluten = true
  }

  return {
    vegetarian: !flesh,
    vegan: !flesh && !animal,
    glutenFree: !gluten,
    lactoseFree: !dairy,
  }
}

export const DIET_OPTIONS: { key: DietKey; label: string; emoji: string }[] = [
  { key: 'vegetarian', label: 'Végétarien', emoji: '🥕' },
  { key: 'vegan', label: 'Vegan', emoji: '🌱' },
  { key: 'glutenFree', label: 'Sans gluten', emoji: '🌾' },
  { key: 'lactoseFree', label: 'Sans lactose', emoji: '🥛' },
]
