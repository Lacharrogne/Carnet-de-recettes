import { useMemo, useState } from 'react'

import { getRecipeNutrition, formatEuro } from '../../lib/recipeNutrition'
import { useNutritionPreference } from '../../lib/nutritionPreference'
import type { Recipe } from '../../types/recipe'

/**
 * Carte d'ESTIMATION nutrition + coût d'une recette (par portion). Purement
 * calculée à partir des ingrédients — aucune donnée à saisir. Ne s'affiche que
 * si au moins un ingrédient a pu être estimé. Le coût total suit le nombre de
 * personnes affiché sur la fiche.
 */
export default function RecipeNutritionCard({
  recipe,
  selectedServings,
}: {
  recipe: Recipe
  selectedServings: number
}) {
  const nutrition = useMemo(() => getRecipeNutrition(recipe), [recipe])
  const { blurNutrition } = useNutritionPreference()
  const [revealed, setRevealed] = useState(false)

  if (nutrition.recognized === 0) {
    return null
  }

  const isHidden = blurNutrition && !revealed

  const { perServing, costPerServing, recognized, totalIngredients } = nutrition
  const lowConfidence = nutrition.coverage < 0.5

  const macros = [
    { label: 'Protéines', value: `${perServing.prot} g`, emoji: '💪' },
    { label: 'Glucides', value: `${perServing.carb} g`, emoji: '🌾' },
    { label: 'Lipides', value: `${perServing.fat} g`, emoji: '🫒' },
  ]

  return (
    <div className="mt-7 bg-white print:hidden sm:mt-8 rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-50 text-2xl">
            📊
          </span>

          <div>
            <h3 className="text-lg text-stone-950">
              Nutrition &amp; coût
            </h3>
            <p className="text-sm text-stone-500">Estimation, par portion</p>
          </div>
        </div>

        {isHidden ? (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="shrink-0 rounded-full bg-orange-50 px-3 py-1 text-xs font-black text-orange-700 transition hover:bg-orange-100"
          >
            👁️ Afficher
          </button>
        ) : blurNutrition ? (
          <button
            type="button"
            onClick={() => setRevealed(false)}
            className="shrink-0 rounded-full bg-cream-50 px-3 py-1 text-xs font-black text-stone-500 ring-1 ring-bark transition hover:bg-white"
          >
            Masquer
          </button>
        ) : (
          <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-black text-orange-700">
            ≈ estimation
          </span>
        )}
      </div>

      <div className="relative">
        {isHidden && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 text-center">
            <p className="text-sm font-black text-stone-600">
              Infos nutritionnelles masquées
            </p>
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="text-xs font-bold text-orange-700 underline underline-offset-2"
            >
              Afficher quand même
            </button>
          </div>
        )}

        <div
          aria-hidden={isHidden}
          className={
            isHidden
              ? 'pointer-events-none select-none blur-md'
              : undefined
          }
        >
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="p-4 rounded-2xl border border-stone-200 bg-stone-50">
          <p className="text-3xl font-black text-orange-600">
            {perServing.kcal}
          </p>
          <p className="mt-1 text-sm font-bold text-stone-600">kcal / pers.</p>
        </div>

        <div className="p-4 rounded-2xl border border-stone-200 bg-stone-50">
          <p className="text-3xl font-black text-green-700">
            {formatEuro(costPerServing)}
          </p>
          <p className="mt-1 text-sm font-bold text-stone-600">/ pers.</p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {macros.map((macro) => (
          <div
            key={macro.label}
            className="px-3 py-2.5 text-center rounded-2xl border border-stone-200 bg-stone-50"
          >
            <p className="text-base font-black text-stone-900">{macro.value}</p>
            <p className="mt-0.5 text-xs font-semibold text-stone-500">
              {macro.emoji} {macro.label}
            </p>
          </div>
        ))}
      </div>

      <p className="mt-3 text-sm font-semibold text-stone-600">
        Coût total estimé pour {selectedServings} personne{selectedServings > 1 ? 's' : ''}&nbsp;:{' '}
        <span className="font-black text-stone-900">
          {formatEuro(costPerServing * selectedServings)}
        </span>
      </p>

      <p className="mt-3 text-xs leading-5 text-stone-500">
        Estimation basée sur {recognized}/{totalIngredients} ingrédient
        {totalIngredients > 1 ? 's' : ''} reconnu
        {recognized > 1 ? 's' : ''}
        {lowConfidence
          ? '. Précisez les quantités pour affiner.'
          : '. Les valeurs restent indicatives.'}
      </p>

      <p className="mt-2 text-xs leading-5 text-stone-500">
        🏃 Ces calories peuvent nourrir votre suivi dans Carnet de sport · 🪙 le
        coût, votre budget repas.
      </p>
        </div>
      </div>
    </div>
  )
}
