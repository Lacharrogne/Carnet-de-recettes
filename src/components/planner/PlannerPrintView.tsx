import { formatMinutes } from '../../lib/kitchenDuration'
import { LOGO_SRC } from '../../data/brand'
import type {
  DayKey,
  MealKey,
  MealPlannerState,
} from '../../lib/weeklyPlanner'
import type { Recipe } from '../../types/recipe'

type PlannerPrintViewProps = {
  weekCompletion: number
  plannedMealsCount: number
  plannedDaysCount: number
  estimatedIngredientsCount: number
  planner: MealPlannerState
  recipesById: Map<string, Recipe>
  peopleFor: (day: DayKey, meal: MealKey, recipe: Recipe) => number
  days: { key: DayKey; label: string; shortLabel: string; emoji: string }[]
  meals: { key: MealKey; label: string; emoji: string }[]
}

// Vue dédiée à l'impression du planning (masquée à l'écran, visible à l'impression).
export default function PlannerPrintView({
  weekCompletion,
  plannedMealsCount,
  plannedDaysCount,
  estimatedIngredientsCount,
  planner,
  recipesById,
  peopleFor,
  days,
  meals,
}: PlannerPrintViewProps) {
  return (
    <>
      <style>
        {`
          .print-planning {
            display: none;
          }

          @media print {
            @page {
              size: A4;
              margin: 10mm;
            }

            body {
              background: white !important;
            }

            body * {
              visibility: hidden !important;
            }

            /* Invisible ne suffit pas : l'écran garderait sa hauteur, en pages blanches. */
            header,
            footer,
            .screen-planning {
              display: none !important;
            }

            main {
              padding: 0 !important;
            }

            .print-planning,
            .print-planning * {
              visibility: visible !important;
            }

            .print-planning {
              display: block !important;
              padding: 0;
              color: #22183a;
              background: white;
              font-family: Nunito, Arial, sans-serif;
            }

            .print-card {
              border: 1px solid #22183a;
              border-radius: 14px;
              padding: 12px;
              break-inside: avoid;
              background: #fff6e9;
            }

            .print-day-grid {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 10px;
            }

            .print-section-title {
              margin-top: 18px;
              margin-bottom: 8px;
              color: #c2381b;
              font-size: 10px;
              font-weight: 900;
              text-transform: uppercase;
              letter-spacing: 0.08em;
            }

            .print-muted {
              color: #6e6482;
            }
          }
        `}
      </style>

      <div className="print-planning">
        <div className="mb-5 flex items-center justify-between border-b border-stone-200 pb-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-orange-600">
              Carnet de recettes
            </p>

            <h1 className="mt-1 text-3xl font-black">
              Planning de la semaine
            </h1>

            <p className="mt-1 text-sm text-stone-500">
              Imprimé le {new Date().toLocaleDateString('fr-FR')}
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-2xl ring-1 ring-bark bg-cream-50 px-4 py-3">
            <img
              src={LOGO_SRC}
              alt="Carnet de recettes"
              className="h-14 w-14 object-contain"
            />

            <div>
              <p className="text-lg font-black">Carnet de recettes</p>
              <p className="text-xs font-bold text-stone-500">
                Cuisine maison et petits plats
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3">
          <div className="print-card">
            <p className="text-2xl font-black text-orange-600">
              {weekCompletion}&nbsp;%
            </p>
            <p className="text-xs font-bold">des déjeuners et dîners</p>
          </div>

          <div className="print-card">
            <p className="text-2xl font-black text-orange-600">
              {plannedMealsCount}
            </p>
            <p className="text-xs font-bold">
              {plannedMealsCount > 1 ? 'recettes prévues' : 'recette prévue'}
            </p>
          </div>

          <div className="print-card">
            <p className="text-2xl font-black text-green-700">
              {plannedDaysCount}
            </p>
            <p className="text-xs font-bold">
              {plannedDaysCount > 1 ? 'jours organisés' : 'jour organisé'}
            </p>
          </div>

          <div className="print-card">
            <p className="text-2xl font-black">{estimatedIngredientsCount}</p>
            <p className="text-xs font-bold">ingrédients estimés</p>
          </div>
        </div>

        <p className="print-section-title">Semaine détaillée</p>

        <div className="print-day-grid">
          {days.map((day) => {
            const dayMealsCount = meals.filter(
              (meal) => planner[day.key][meal.key],
            ).length

            return (
              <div key={day.key} className="print-card">
                <div className="mb-3 flex items-start justify-between">
                  <div>
                    <p className="text-xs font-black uppercase text-orange-600">
                      {day.shortLabel}
                    </p>

                    <h2 className="text-xl font-black">{day.label}</h2>
                  </div>

                  <p className="rounded-full ring-1 ring-bark bg-white px-3 py-1 text-xs font-black">
                    {dayMealsCount}/{meals.length}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {meals.map((meal) => {
                    const recipeId = planner[day.key][meal.key]
                    const recipe = recipeId ? recipesById.get(recipeId) : null

                    return (
                      <div key={meal.key}>
                        <p className="mb-1 font-black text-orange-600">
                          {meal.emoji} {meal.label}
                        </p>

                        {recipe ? (
                          <div>
                            <p className="font-extrabold">{recipe.title}</p>

                            <p className="text-xs print-muted">
                              {formatMinutes(recipe.prepTime + recipe.cookTime)} ·{' '}
                              {peopleFor(day.key, meal.key, recipe)} pers.
                            </p>
                          </div>
                        ) : (
                          <p className="text-sm print-muted">
                            Aucun repas prévu.
                          </p>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
