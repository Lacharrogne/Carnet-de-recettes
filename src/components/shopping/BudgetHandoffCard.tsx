import { useState } from 'react'

import { buildGroceriesExpenseUrl, parseEuroAmount } from '../../lib/budgetLink'

type BudgetHandoffCardProps = {
  /** Nombre d'articles cochés (= achetés). */
  checkedCount: number
}

/**
 * « Courses faites ? » : propose de noter le ticket de caisse dans le Carnet
 * de budget. Rien n'est écrit ici — le budget s'ouvre sur un formulaire
 * pré-rempli que la personne valide elle-même.
 */
export default function BudgetHandoffCard({ checkedCount }: BudgetHandoffCardProps) {
  const [amountInput, setAmountInput] = useState('')
  const amount = parseEuroAmount(amountInput)
  const hasInvalidAmount = amountInput.trim() !== '' && amount === null
  const href = buildGroceriesExpenseUrl({ amount, itemCount: checkedCount })

  return (
    <div className="mt-6 rounded-2xl bg-emerald-50 p-5 text-sm leading-7 text-emerald-950 ring-1 ring-emerald-100">
      <p className="font-black">Courses faites&nbsp;? Notez-les dans votre budget</p>

      <p className="text-emerald-900">
        Indiquez le montant du ticket&nbsp;: le Carnet de budget s’ouvre avec la
        dépense prête, vous n’avez plus qu’à valider.
      </p>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <label className="block">
          <span className="sr-only">Montant du ticket de caisse</span>
          <input
            value={amountInput}
            onChange={(event) => setAmountInput(event.target.value)}
            inputMode="decimal"
            placeholder="Montant du ticket, ex : 54,20"
            aria-invalid={hasInvalidAmount}
            className="w-full rounded-2xl bg-white px-4 py-3 font-semibold text-stone-900 ring-1 ring-emerald-200 outline-none transition placeholder:text-stone-400 focus:ring-2 focus:ring-emerald-500/50"
          />
        </label>

        <a
          href={href}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center justify-center rounded-2xl bg-emerald-700 px-5 py-3 text-center font-black text-white transition hover:bg-emerald-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
        >
          Noter dans mon budget
        </a>
      </div>

      {hasInvalidAmount && (
        <p className="mt-2 font-semibold text-red-700">
          Montant non reconnu&nbsp;: il restera à saisir dans le budget.
        </p>
      )}
    </div>
  )
}
