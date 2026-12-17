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
    <section className="rounded-[2rem] bg-white p-5 shadow-sm ring-1 ring-bark sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-bold text-orange-600">En cuisine</p>
    
          <h2 className="text-2xl font-black text-stone-950">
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
              className="flex gap-3 rounded-[1.4rem] bg-cream-50 px-4 py-4 text-stone-700 ring-1 ring-bark sm:gap-4"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-500 text-sm font-black text-espresso">
                {index + 1}
              </span>
    
              <span className="text-sm leading-7 sm:text-base">
                {step}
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
