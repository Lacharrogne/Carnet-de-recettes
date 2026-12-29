import type { Recipe } from '../types/recipe'
import { foodTokens, foodWords, isLinkWord, isTapWater } from './foodWords'
import { readQuantity, scaleIngredientText } from './ingredientScaling'

/** Pur et testé : ce qu'il faut acheter pour une recette prévue au planning. */

const BAKED = new Set<Recipe['category']>(['Sucré', 'Petit-déjeuner'])

/**
 * Portions à préparer pour une fois : le nombre de personnes à table. Un gâteau
 * de 8 parts reste entier à 4 : personne ne fait un demi-gâteau.
 */
export function servingsForPlan(recipe: Pick<Recipe, 'servings' | 'category'>, table: number | null) {
  const base = Math.max(1, recipe.servings)
  if (table === null) return base
  return BAKED.has(recipe.category) ? Math.max(base, table) : table
}

export type RecipeLine = {
  id: number
  text: string
  checked: boolean
  /** Ajoutée par l'autre personne d'une liste partagée : on n'y touche pas. */
  isOther?: boolean
}

const MAX_SERVINGS = 240
/** Les quantités sont arrondies à l'affichage : ce qui reste en dessous n'est pas un manque. */
const ROUNDING = 0.03
const clean = (text: string) => text.trim().toLowerCase()

const UNITS: Record<string, [unit: string, size: number]> = {
  g: ['g', 1], gr: ['g', 1], gramme: ['g', 1], grammes: ['g', 1], kg: ['g', 1000],
  ml: ['ml', 1], cl: ['ml', 10], dl: ['ml', 100], l: ['ml', 1000], litre: ['ml', 1000], litres: ['ml', 1000],
}

/** « 1,25 kg de farine » : 1250, et « g farine » pour reconnaître le même produit. */
function measure(text: string): { amount: number | null; product: string } {
  const quantity = readQuantity(text)
  const [, word = '', rest = ''] = /^\s*(\p{L}*)(.*)$/su.exec(quantity ? quantity.rest : text) ?? []
  const unit = quantity ? UNITS[word.toLowerCase()] : undefined
  const words = foodWords(unit ? rest : word + rest).filter((item) => !isLinkWord(item))
  return {
    amount: quantity ? quantity.value * (unit?.[1] ?? 1) : null,
    product: [unit?.[0] ?? '', ...words].join(' '),
  }
}

/** Nombre de portions écrit sur une ligne de la liste, `Infinity` sans quantité (« sel »), sinon `null`. */
function servingsOnLine(ingredient: string, base: number, line: string, expected: number): number | null {
  const at = (servings: number) => clean(scaleIngredientText(ingredient, base, servings))
  const wanted = clean(line)
  if (at(expected) === wanted) return at(expected) === at(expected * 2) ? Infinity : expected
  for (let servings = 1; servings <= MAX_SERVINGS; servings += 1) {
    if (at(servings) === wanted) return servings
  }
  // Achetée avant que la recette change : « 10 g » alors qu'il en faut maintenant 7,5 g par personne.
  const [one, bought] = [measure(ingredient), measure(line)]
  if (!one.amount || !bought.amount || one.product !== bought.product) return null
  return (bought.amount / one.amount) * base
}

type Ingredients = Pick<Recipe, 'ingredients' | 'servings'>
type Group = { text: string; count: number }

/** Ce qui s'achète. « 1 œuf » pour la pâte et « 1 œuf » pour la crème : deux œufs. */
function groupIngredients(recipe: Ingredients): Group[] {
  const groups = new Map<string, Group>()
  for (const ingredient of recipe.ingredients.map((item) => item.trim())) {
    if (!ingredient || isTapWater(ingredient)) continue
    const known = groups.get(clean(ingredient))
    groups.set(clean(ingredient), { text: ingredient, count: (known?.count ?? 0) + 1 })
  }
  return [...groups.values()]
}

/**
 * Met la liste au bon compte pour `wanted` portions. Ce qui est coché est déjà
 * acheté : seule la différence est ajoutée. Une ligne pas encore cochée est
 * remplacée par la bonne quantité.
 */
export function reconcileRecipeLines(
  recipe: Ingredients,
  wanted: number,
  lines: RecipeLine[],
): { add: string[]; remove: number[] } {
  const base = Math.max(1, recipe.servings)
  const free = new Set(lines)
  const kept = new Set<RecipeLine>()
  const outdated = new Set<RecipeLine>()
  const add: string[] = []

  for (const { text, count } of groupIngredients(recipe)) {
    const target = wanted * count
    const found = [...free].flatMap((line) => {
      const servings = servingsOnLine(text, base, line.text, target)
      return servings === null ? [] : [{ line, servings }]
    })
    const bought = found
      .filter(({ line }) => line.checked || line.isOther)
      .sort((a, b) => Math.abs(a.servings - target) - Math.abs(b.servings - target))

    let missing = target
    for (const { line, servings } of bought) {
      if (missing <= target * ROUNDING) break
      free.delete(line)
      missing -= servings
    }

    const pending = found.filter(({ line }) => !line.checked && !line.isOther)
    for (const { line } of pending) outdated.add(line)
    if (missing <= target * ROUNDING) continue

    const wantedText = scaleIngredientText(text, base, missing)
    const right = pending.find(({ line }) => clean(line.text) === clean(wantedText))
    if (right) {
      kept.add(right.line)
      free.delete(right.line)
    } else add.push(wantedText)
  }

  return { add, remove: [...outdated].filter((line) => !kept.has(line)).map((line) => line.id) }
}

export type OwnedLine = Omit<RecipeLine, 'isOther'> & { author: string }

export type ListChanges = {
  add: { text: string; author: string }[]
  /** Corrigées sur place : la ligne garde sa position et la personne qui l'a ajoutée. */
  update: { id: number; text: string }[]
  remove: number[]
}

/** L'ingrédient d'avant que remplace chaque ingrédient d'après. */
function pairIngredients(before: Group[], after: Group[]): Map<Group, Group> {
  const pairs = new Map<Group, Group>()
  const left = new Set(before)
  const pair = (isSame: (old: Group, next: Group) => boolean) => {
    for (const next of after) {
      const old = pairs.has(next) ? undefined : [...left].find((item) => isSame(item, next))
      if (!old) continue
      pairs.set(next, old)
      left.delete(old)
    }
  }
  const food = (group: Group) => foodTokens(group.text)[0]
  pair((old, next) => clean(old.text) === clean(next.text))
  pair((old, next) => food(old) !== undefined && food(old) === food(next))
  // « beurre » devenu « margarine », à la même place.
  if (before.length === after.length) pair((old, next) => before.indexOf(old) === after.indexOf(next))
  return pairs
}

function mostFrequent(values: number[]): number {
  const count = (value: number) => values.filter((item) => item === value).length
  return values.reduce((best, value) => (count(value) > count(best) ? value : best), values[0] ?? 0)
}

/**
 * La recette vient de changer : corrige ses lignes, et elles seules. Une ligne
 * cochée ne bouge jamais, on ajoute seulement ce qui manque. Un ingrédient
 * enlevé de la liste à la main n'y revient pas, sauf s'il est nouveau.
 *
 * `me` : portions prévues dans mon planning, avant et après (0 : pas prévue).
 * Celles d'une autre personne de la liste se lisent dans ses propres lignes.
 */
export function followRecipeEdit(
  before: Ingredients,
  after: Ingredients,
  lines: OwnedLine[],
  me: { author: string; before: number; after: number },
): ListChanges {
  const [oldBase, base] = [Math.max(1, before.servings), Math.max(1, after.servings)]
  const [oldGroups, groups] = [groupIngredients(before), groupIngredients(after)]
  const pairs = pairIngredients(oldGroups, groups)
  const gone = oldGroups.filter((group) => ![...pairs.values()].includes(group))
  const changes: ListChanges = { add: [], update: [], remove: [] }

  const others = [...new Set(lines.map((line) => line.author))].filter((author) => author !== me.author)
  /** Portions déjà apportées par les autres, par ingrédient. */
  const covered = new Map<Group, number>()

  for (const author of [...others, me.author]) {
    const own = lines.filter((line) => line.author === author)
    const isMe = author === me.author
    if (own.length === 0 && !(isMe && me.after > 0)) continue

    const read = (group: Group, line: OwnedLine, expected: number) =>
      servingsOnLine(group.text, oldBase, line.text, expected * group.count)
    const guess = mostFrequent(
      own.flatMap((line) =>
        oldGroups.flatMap((group) => {
          const servings = read(group, line, me.before || oldBase)
          return servings !== null && Number.isFinite(servings) ? [servings / group.count] : []
        }),
      ),
    )
    const usual = (isMe && me.before) || guess || oldBase

    // Chaque ligne va à l'ingrédient dont elle est le plus proche.
    const linesOf = new Map<Group, { line: OwnedLine; servings: number }[]>()
    for (const line of own) {
      const [best] = oldGroups
        .flatMap((group) => {
          const servings = read(group, line, usual)
          if (servings === null) return []
          const isNamed = servings === Infinity
          return [{ group, servings: isNamed ? usual * group.count : servings }]
        })
        .sort((a, b) => Math.abs(a.servings - usual * a.group.count) - Math.abs(b.servings - usual * b.group.count))
      if (best) linesOf.set(best.group, [...(linesOf.get(best.group) ?? []), { line, servings: best.servings }])
    }

    const isPlanned = isMe ? me.after > 0 : linesOf.size > oldGroups.length / 2

    for (const group of groups) {
      const old = pairs.get(group)
      const found = (old && linesOf.get(old)) ?? []
      const listed = found.reduce((total, { servings }) => total + servings, 0)

      let target: number
      if (old && found.length === 0) continue
      if (!old) {
        if (!isPlanned) continue
        target = (isMe ? me.after : usual) * group.count
        if (isMe) target -= covered.get(group) ?? 0
      } else if (isMe && me.after > 0) {
        // Liste commune : l'autre personne en apporte une partie, on ne bouge que la différence.
        target = others.length > 0
          ? (listed / old.count + me.after - me.before) * group.count
          : me.after * group.count
      } else target = (listed / old.count) * group.count

      covered.set(group, (covered.get(group) ?? 0) + target)
      const isUnchanged = old && clean(old.text) === clean(group.text) && old.count === group.count && oldBase === base
      // Mon planning donne le bon compte : une ligne restée fausse se corrige aussi.
      const isKnown = isMe && me.after > 0 && (others.length === 0 || me.before !== me.after)
      if (isUnchanged && !isKnown) continue

      const pending = found.filter(({ line }) => !line.checked).map(({ line }) => line)
      const bought = found
        .filter(({ line }) => line.checked)
        .reduce((total, { line }) => total + (servingsOnLine(group.text, base, line.text, target) ?? 0), 0)
      const missing = target - bought
      if (missing <= target * ROUNDING) {
        changes.remove.push(...pending.map((line) => line.id))
        continue
      }
      const text = scaleIngredientText(group.text, base, missing)
      const kept = pending.find((line) => clean(line.text) === clean(text)) ?? pending[0]
      if (!kept) changes.add.push({ text, author })
      else if (clean(kept.text) !== clean(text)) changes.update.push({ id: kept.id, text })
      changes.remove.push(...pending.filter((line) => line !== kept).map((line) => line.id))
    }

    for (const group of gone) {
      for (const { line } of linesOf.get(group) ?? []) if (!line.checked) changes.remove.push(line.id)
    }
  }
  return changes
}
