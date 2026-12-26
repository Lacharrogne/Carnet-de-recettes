import { shoppingItemName } from './shoppingAggregation'

/**
 * Articles tapés à la main (lait, pain, café), gardés pour être remis dans la
 * liste d'un toucher la fois suivante. Rangés sur l'appareil, par personne.
 */
export type ShoppingHabit = {
  /** Dernière écriture, quantité comprise : « 6 œufs ». */
  text: string
  /** Nombre de jours différents où l'article a été ajouté. */
  days: number
  /** Dernier jour d'ajout (AAAA-MM-JJ). */
  last: string
}

const MAX_KEPT = 60
export const MAX_SHOWN = 12

const byUse = (a: ShoppingHabit, b: ShoppingHabit) =>
  b.days - a.days || b.last.localeCompare(a.last)

/** Retient les articles qu'on vient d'ajouter ; le moins utilisé sort quand il y en a trop. */
export function learnHabits(habits: ShoppingHabit[], texts: string[], today: string): ShoppingHabit[] {
  const kept = new Map(habits.map((habit) => [shoppingItemName(habit.text), habit]))
  const added = new Set<string>()
  for (const text of texts) {
    const name = shoppingItemName(text)
    if (!name || text.length > 60) continue
    const known = kept.get(name)
    added.add(name)
    kept.set(name, {
      text: text.trim(),
      days: (known?.days ?? 0) + (known?.last === today ? 0 : 1),
      last: today,
    })
  }
  // Ce qu'on vient d'ajouter reste toujours, sinon un nouvel article n'entrerait jamais.
  return [...kept]
    .sort(([a, first], [b, second]) => Number(added.has(b)) - Number(added.has(a)) || byUse(first, second))
    .slice(0, MAX_KEPT)
    .map(([, habit]) => habit)
}

/** À proposer : les plus fréquents d'abord, sans ceux qui sont déjà à acheter. */
export function suggestHabits(habits: ShoppingHabit[], toBuy: { text: string }[]): ShoppingHabit[] {
  const present = new Set(toBuy.map((item) => shoppingItemName(item.text)))
  return habits.filter((habit) => !present.has(shoppingItemName(habit.text))).sort(byUse)
}

const storageKey = (userId: string) => `recettes-shopping-habits:${userId}`

/** `null` : rien n'a encore été retenu sur cet appareil. */
export function loadHabits(userId: string): ShoppingHabit[] | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey(userId)) ?? 'null')
    return Array.isArray(value) ? (value as ShoppingHabit[]) : null
  } catch {
    return null
  }
}

export function saveHabits(userId: string, habits: ShoppingHabit[]) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(habits))
  } catch {
    /* stockage plein ou bloqué : l'ajout à la liste, lui, a bien eu lieu */
  }
}

export function forgetHabits(userId: string) {
  try {
    localStorage.removeItem(storageKey(userId))
  } catch {
    /* rien à effacer */
  }
}
