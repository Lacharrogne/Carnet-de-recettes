import { STATUS_BADGES } from '../../lib/recipeStatus'
import { formatMinutes } from '../../lib/kitchenDuration'
import { Link } from 'react-router-dom'
import type { Recipe } from '../../types/recipe'

type RecipeHeroProps = {
  imageToDisplay: string
  recipe: Recipe
  authorAvatarUrl: string
  authorName: string
  authorLetter: string
  authorBio: string
  totalTime: number
  selectedServings: number
}

/** En-tête de la fiche : photo, titre, auteur, temps, portions et catégories. */
export function RecipeHero({
  imageToDisplay,
  recipe,
  authorAvatarUrl,
  authorName,
  authorLetter,
  authorBio,
  totalTime,
  selectedServings,
}: RecipeHeroProps) {
  return (
    <article className="overflow-hidden rounded-3xl shadow-md bg-white">
    <div>
      <div className="relative w-full bg-cream-200">
        {typeof imageToDisplay === 'string' &&
        imageToDisplay.startsWith('http') ? (
          <img
            src={imageToDisplay}
            alt={recipe.title}
            className="h-72 w-full object-cover sm:h-96 lg:h-[30rem]"
          />
        ) : (
          <div className="flex h-72 items-center justify-center text-7xl sm:h-96 sm:text-8xl lg:h-[30rem]">
            {recipe.image || '🍽️'}
          </div>
        )}
      </div>
    
      <div className="px-5 py-7 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
        <div className="min-w-0">
        <div className="mb-5 flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="rounded-full bg-terracotta-soft px-4 py-2 text-xs font-bold text-terracotta-deep sm:text-sm">
            {recipe.category}
          </span>
    
          <span className="rounded-full bg-card px-4 py-2 text-xs font-bold text-cacao shadow-soft ring-1 ring-bark sm:text-sm">
            {recipe.difficulty}
          </span>

          {recipe.status !== 'published' && (
            <span className="rounded-full bg-honey-soft px-4 py-2 text-xs font-bold text-cacao shadow-soft ring-1 ring-bark sm:text-sm">
              {STATUS_BADGES[recipe.status]}
            </span>
          )}
        </div>
    
        <p className="pop-eyebrow mb-2">
          Recette maison
        </p>
    
        <h1 className="pop-title">
          {recipe.title}
        </h1>
    
        <p className="mt-4 max-w-2xl text-base leading-7 text-stone-600 sm:mt-5 sm:text-lg sm:leading-8">
          {recipe.description}
        </p>
    
        {recipe.userId && (
          <Link
            to={`/users/${recipe.userId}`}
            className="mt-6 block rounded-3xl bg-white p-4 shadow-sm transition hover:bg-orange-50 print:hidden sm:mt-7 sm:rounded-3xl sm:p-5"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-orange-500 text-xl font-black text-espresso ring-2 ring-white sm:h-16 sm:w-16 sm:text-2xl">
                {authorAvatarUrl ? (
                  <img
                    src={authorAvatarUrl}
                    alt={authorName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  authorLetter
                )}
              </div>
    
              <div className="min-w-0">
                <p className="text-sm font-bold text-stone-500">
                  Recette proposée par
                </p>
    
                <p className="truncate text-lg font-black text-stone-950">
                  {authorName}
                </p>
    
                <p className="mt-1 text-sm font-bold text-orange-700">
                  Voir le profil →
                </p>
              </div>
            </div>
    
            {authorBio && (
              <p className="mt-4 line-clamp-3 leading-7 text-stone-600">
                {authorBio}
              </p>
            )}
          </Link>
        )}
    
        <div className="mt-7 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-4">
          <div className="px-4 py-4 rounded-2xl border border-stone-200 bg-stone-50">
            <p className="text-xs font-medium text-stone-500 sm:text-sm">
              Préparation
            </p>
    
            <p className="mt-1 text-lg font-black text-stone-950 sm:text-xl">
              {formatMinutes(recipe.prepTime)}
            </p>
          </div>
    
          <div className="px-4 py-4 rounded-2xl border border-stone-200 bg-stone-50">
            <p className="text-xs font-medium text-stone-500 sm:text-sm">
              Cuisson
            </p>
    
            <p className="mt-1 text-lg font-black text-stone-950 sm:text-xl">
              {recipe.cookTime > 0 ? formatMinutes(recipe.cookTime) : 'Sans cuisson'}
            </p>
          </div>
    
          <div className="px-4 py-4 rounded-2xl border border-stone-200 bg-stone-50">
            <p className="text-xs font-medium text-stone-500 sm:text-sm">
              Total
            </p>
    
            <p className="mt-1 text-lg font-black text-stone-950 sm:text-xl">
              {formatMinutes(totalTime)}
            </p>
          </div>
    
          <div className="px-4 py-4 rounded-2xl border border-stone-200 bg-stone-50">
            <p className="text-xs font-medium text-stone-500 sm:text-sm">
              Portions
            </p>
    
            <p className="mt-1 text-lg font-black text-stone-950 sm:text-xl">
              {selectedServings} pers.
            </p>
          </div>
        </div>
    
        {recipe.tags.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {recipe.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-cream-300 px-3 py-1 text-sm font-semibold text-stone-600"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
        </div>
    
                  </div>
    </div>
    </article>
  )
}
