import { useState } from 'react'
import { displayFractions } from '../../lib/displayUnits'
import { capitalize } from '../../lib/shoppingAggregation'
import { MAX_SHOWN, type ShoppingHabit } from '../../lib/shoppingHabits'

type UsualItemsProps = {
  /** Déjà triés, sans ce qui est à acheter. */
  habits: ShoppingHabit[]
  onAdd: (text: string) => void
  onForget: (text: string) => void
}

/** Articles tapés les fois d'avant : un toucher les remet dans la liste. */
export default function UsualItems({ habits, onAdd, onForget }: UsualItemsProps) {
  const [isEditing, setIsEditing] = useState(false)
  if (habits.length === 0) return null
  const shown = (isEditing ? habits : habits.slice(0, MAX_SHOWN)).map(({ text }) => ({ text, label: displayFractions(text) }))

  return (
    <section aria-label="Vos habituels" className="mt-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-black text-stone-950">Vos habituels</h3>
        <button
          type="button"
          onClick={() => setIsEditing(!isEditing)}
          className="rounded-full px-2 py-1 text-sm font-black text-terracotta-deep hover:underline"
        >
          {isEditing ? 'Terminé' : 'Modifier'}
        </button>
      </div>

      <p className="mt-1 text-sm text-stone-600">
        {isEditing ? 'Touchez un article pour ne plus le voir ici.' : 'Touchez un article pour le remettre dans la liste.'}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {shown.map(({ text, label }) => (
          <button
            key={text}
            type="button"
            onClick={() => (isEditing ? onForget(text) : onAdd(text))}
            aria-label={isEditing ? `Ne plus proposer ${label}` : `Remettre ${label} dans la liste`}
            className={`max-w-full truncate rounded-full border px-3.5 py-2 text-sm font-black transition ${
              isEditing
                ? 'border-red-300 bg-red-50 text-red-700'
                : 'border-stone-900 bg-white text-stone-900 hover:bg-orange-50'
            }`}
          >
            <span aria-hidden="true">{isEditing ? '× ' : '+ '}</span>
            {capitalize(label)}
          </button>
        ))}
      </div>
    </section>
  )
}
