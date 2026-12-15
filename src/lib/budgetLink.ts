import { BUDGET_APP_URL } from '../config/site'

/**
 * Lien « Noter mes courses dans le budget ».
 *
 * Le Carnet de recettes n'écrit JAMAIS directement dans le budget : il ouvre
 * le Carnet de budget sur un formulaire de dépense pré-rempli, et c'est la
 * personne qui valide. Le budget applique alors sa propre logique (solde du
 * compte, enveloppes…). Paramètres lus côté budget par
 * `src/lib/transactionPrefill.ts`.
 */
export function parseEuroAmount(input: string): number | null {
  const raw = input.trim().replace(/\s|€/g, '').replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) return null
  const amount = Number(raw)
  return Number.isFinite(amount) && amount > 0 && amount <= 100_000 ? amount : null
}

export function buildGroceriesExpenseUrl(options: {
  amount: number | null
  itemCount: number
  date?: Date
}): string {
  const params = new URLSearchParams({
    action: 'new',
    titre: 'Courses',
    categorie: 'groceries',
    source: 'recettes',
  })

  if (options.amount !== null) {
    params.set('montant', options.amount.toFixed(2))
  }

  if (options.itemCount > 0) {
    const day = (options.date ?? new Date()).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
    })
    const articles = options.itemCount > 1 ? 'articles' : 'article'
    params.set('note', `${options.itemCount} ${articles} de la liste du ${day}`)
  }

  return `${BUDGET_APP_URL}/transactions?${params.toString()}`
}
