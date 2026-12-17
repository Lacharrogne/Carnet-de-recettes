import { Link } from 'react-router-dom'
import { findLinkedRecipe } from '../../lib/recipeLinks'
import type { Recipe } from '../../types/recipe'
import { RecipeStepsSection } from './RecipeStepsSection'
import type { Dispatch, SetStateAction } from 'react'

type RecipeIngredientsAndStepsProps = {
  recipe: Recipe
  decreaseServings: () => void
  selectedServings: number
  increaseServings: () => void
  resetServings: () => void
  setSelectedServings: Dispatch<SetStateAction<number>>
  scaledIngredients: string[]
  allRecipes: Recipe[]
  handleAddIngredientToShoppingList: (ingredient: string, index: number) => Promise<void>
  addingIngredientIndex: number | null
  openGuidedCooking: () => void
}

/** Ingrédients à préparer (portions ajustables, ajout aux courses) et étapes de la recette. */
export function RecipeIngredientsAndSteps({
  recipe,
  decreaseServings,
  selectedServings,
  increaseServings,
  resetServings,
  setSelectedServings,
  scaledIngredients,
  allRecipes,
  handleAddIngredientToShoppingList,
  addingIngredientIndex,
  openGuidedCooking,
}: RecipeIngredientsAndStepsProps) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-8">
      <section className="rounded-[2rem] bg-white p-5 shadow-sm ring-1 ring-bark sm:p-6">
        <div>
          <p className="font-bold text-orange-600">À préparer</p>
    
          <h2 className="text-2xl font-black text-stone-950">
            Ingrédients
          </h2>
    
          <p className="mt-1 text-sm leading-6 text-stone-500 print:hidden">
            Cliquez sur + pour ajouter uniquement les ingrédients souhaités à
            votre liste de courses.
          </p>
        </div>
    
        <div className="mt-6 rounded-[1.5rem] bg-cream-50 p-4 ring-1 ring-bark print:hidden sm:p-5">
          <p className="text-sm font-black uppercase tracking-wide text-orange-600">
            Adapter les portions
          </p>
    
          <p className="mt-2 text-sm font-semibold leading-6 text-stone-500">
            Recette prévue pour {recipe.servings} personne
            {recipe.servings > 1 ? 's' : ''}. Les quantités sont
            recalculées automatiquement.
          </p>
    
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={decreaseServings}
              disabled={selectedServings <= 1}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-card ring-1 ring-bark text-xl font-black text-orange-700 transition hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              −
            </button>
    
            <div className="flex-1 rounded-full bg-white px-5 py-3 text-center font-black text-stone-950 shadow-sm ring-1 ring-bark sm:flex-none sm:px-6">
              {selectedServings} personne{selectedServings > 1 ? 's' : ''}
            </div>
    
            <button
              type="button"
              onClick={increaseServings}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-orange-500 text-xl font-black text-espresso transition hover:bg-orange-400"
            >
              +
            </button>
    
            <button
              type="button"
              onClick={resetServings}
              className="w-full rounded-full bg-card ring-1 ring-bark px-5 py-3 text-sm font-bold text-orange-700 transition hover:bg-orange-50 sm:w-auto"
            >
              Revenir à {recipe.servings} pers.
            </button>
          </div>
    
          <div className="mt-4 grid grid-cols-4 gap-2 sm:flex sm:flex-wrap">
            {[2, 4, 6, 8].map((servingValue) => (
              <button
                key={servingValue}
                type="button"
                onClick={() => setSelectedServings(servingValue)}
                className={`rounded-full px-3 py-2 text-sm font-black transition sm:px-4 ${
                  selectedServings === servingValue
                    ? 'bg-orange-500 text-espresso'
                    : 'bg-white text-orange-700 ring-1 ring-bark hover:bg-orange-50'
                }`}
              >
                {servingValue}
              </button>
            ))}
          </div>
        </div>
    
        {recipe.ingredients.length > 0 ? (
          <ul className="mt-6 space-y-3">
            {scaledIngredients.map((ingredient, index) => {
              const linkedRecipe = findLinkedRecipe(
                ingredient,
                allRecipes,
                recipe.id,
              )
    
              return (
                <li
                  key={`${ingredient}-${index}`}
                  className="rounded-[1.4rem] bg-cream-100 px-4 py-3 text-stone-700"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-black text-orange-600">•</span>
    
                    <span className="min-w-0 flex-1 text-sm font-medium leading-6 sm:text-base">
                      {ingredient}
                    </span>
    
                    <button
                      type="button"
                      onClick={() =>
                        handleAddIngredientToShoppingList(ingredient, index)
                      }
                      disabled={addingIngredientIndex === index}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-500 text-lg font-black text-espresso transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-60 print:hidden"
                      aria-label={`Ajouter ${ingredient} à la liste de courses`}
                      title="Ajouter à la liste de courses"
                    >
                      {addingIngredientIndex === index ? '…' : '+'}
                    </button>
                  </div>
    
                  {linkedRecipe && (
                    <Link
                      to={`/recipes/${linkedRecipe.id}`}
                      className="mt-2 ml-6 inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-700 transition hover:bg-orange-200 print:hidden"
                      title={`Voir la recette « ${linkedRecipe.title} »`}
                    >
                      🔗 Voir la recette « {linkedRecipe.title} »
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="mt-4 text-stone-500">Aucun ingrédient renseigné.</p>
        )}
      </section>
    
      <RecipeStepsSection
        openGuidedCooking={openGuidedCooking}
        recipe={recipe}
      />
    </div>
  )
}
