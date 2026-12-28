import { displayUnits } from '../../lib/displayUnits'
import Button from '../ui/Button'
import type { Recipe } from '../../types/recipe'

type RecipeStepsSectionProps = {
  openGuidedCooking: () => void
  recipe: Recipe
}

/** Étapes de la recette, avec le bouton du mode cuisine guidé. */
export function RecipeStepsSection({
  openGuidedCooking,
  recipe,
}: RecipeStepsSectionProps) {
  return (
    <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="pop-eyebrow">En cuisine</p>
    
          <h2 className="text-stone-950 text-2xl">
            Préparation
          </h2>
        </div>
    
        <Button
          type="button"
          onClick={openGuidedCooking}
          disabled={recipe.steps.length === 0}
          className="w-full print:hidden sm:w-auto"
        >
          ▶ Lancer
        </Button>
      </div>
    
      {recipe.steps.length > 0 ? (
        <ol className="mt-6 space-y-4">
          {recipe.steps.map((step, index) => (
            <li
              key={`${step}-${index}`}
              className="flex gap-3 px-4 py-4 text-stone-700 sm:gap-4 rounded-2xl border border-stone-200 bg-stone-50"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-500 text-sm font-black text-espresso">
                {index + 1}
              </span>
    
              <span className="text-sm leading-7 sm:text-base">
                {displayUnits(step)}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-4 text-stone-500">Aucune étape renseignée.</p>
      )}
    </section>
  )
}
