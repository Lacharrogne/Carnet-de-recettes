import { useId } from 'react'
import { RECIPE_CATEGORIES } from '../../data/recipeOptions'
import type { Recipe } from '../../types/recipe'
import Input from '../ui/Input'
import Select from '../ui/Select'
import { formatMinutes } from '../../lib/kitchenDuration'
import { totalTime } from '../../lib/recipeFilter'
import DialogShell from '../ui/DialogShell'

type RecipePickerModalProps = {
  // Titre déjà formaté par la page (ex : « Lundi — Déjeuner »).
  title: string
  searchValue: string
  onSearchChange: (value: string) => void
  selectedCategory: string
  onCategoryChange: (value: string) => void
  allCategoriesValue: string
  filteredRecipes: Recipe[]
  syncingRecipeId: Recipe['id'] | null
  getRecipeImage: (recipe: Recipe) => string
  onClose: () => void
  onChooseRecipe: (recipe: Recipe) => void
}

// Modale de sélection d'une recette à ajouter au planning (présentationnel).
export default function RecipePickerModal({
  title,
  searchValue,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  allCategoriesValue,
  filteredRecipes,
  syncingRecipeId,
  getRecipeImage,
  onClose,
  onChooseRecipe,
}: RecipePickerModalProps) {
  const titleId = useId()

  return (
    <DialogShell
      onClose={onClose}
      titleId={titleId}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-stone-950/40 px-4 py-6"
      panelClassName="flex max-h-[88vh] w-full max-w-5xl flex-col rounded-3xl bg-cream-50 p-4 md:p-8 shadow-lg"
    >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div id={titleId}>
              <p className="pop-eyebrow">
                Ajouter une recette
              </p>

              <h2 className="mt-2 text-stone-950 text-2xl">{title}</h2>
            </div>

            <p className="mt-2 hidden max-w-2xl font-semibold leading-7 text-stone-500 sm:block">
              Recherchez une recette, filtrez par catégorie, puis ajoutez-la au
              planning.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="pop-btn pop-btn-secondary"
          >
            Fermer
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[1fr_0.45fr]">
          <Input
            value={searchValue}
            onChange={(event) => onSearchChange(event.target.value)}
            aria-label="Rechercher une recette"
            placeholder="Rechercher : pâtes, gâteau, poulet..."
            data-dialog-focus
          />

          <Select
            value={selectedCategory}
            onChange={(event) => onCategoryChange(event.target.value)}
            aria-label="Filtrer par catégorie"
          >
            <option value={allCategoriesValue}>Toutes les catégories</option>

            {RECIPE_CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>
                {category.emoji} {category.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-2">
          {filteredRecipes.length === 0 ? (
            <div className="p-6 text-center text-stone-500 rounded-2xl border border-stone-200 bg-stone-50">
              Aucune recette trouvée.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {filteredRecipes.map((recipe) => {
                const image = getRecipeImage(recipe)
                const isImageUrl =
                  typeof image === 'string' && image.startsWith('http')
                const isSyncing = syncingRecipeId === recipe.id

                return (
                  <button
                    key={recipe.id}
                    type="button"
                    onClick={() => onChooseRecipe(recipe)}
                    disabled={isSyncing}
                    className="group flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left sm:gap-4 sm:p-4 shadow-sm transition hover:-translate-y-0.5 hover:bg-orange-50 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-cream-200 text-3xl">
                      {isImageUrl ? (
                        <img
                          src={image}
                          alt={recipe.title}
                          className="h-full w-full object-cover transition group-hover:scale-105"
                        />
                      ) : (
                        image
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-base font-black sm:text-xl text-stone-950">
                        {recipe.title}
                      </p>

                      <p className="mt-1 line-clamp-1 font-semibold text-stone-500">
                        {recipe.description}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-black text-orange-700">
                          {recipe.category}
                        </span>

                        <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-stone-600 ring-1 ring-bark">
                          {totalTime(recipe) > 0 ? formatMinutes(totalTime(recipe)) : 'Durée non précisée'}
                        </span>

                        <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-stone-600 ring-1 ring-bark">
                          {recipe.servings} pers.
                        </span>
                      </div>
                    </div>

                    <span className="hidden rounded-full bg-orange-500 px-5 py-3 font-black text-espresso md:block">
                      Ajouter
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
    </DialogShell>
  )
}
