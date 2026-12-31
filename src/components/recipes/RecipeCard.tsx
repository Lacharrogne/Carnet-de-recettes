import { STATUS_BADGES } from '../../lib/recipeStatus'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { askAccount } from '../../lib/accountReasons'

import { useAuth } from '../../context/useAuth'
import { useEntitlement } from '../../lib/useEntitlement'
import { getRecipeNutrition } from '../../lib/recipeNutrition'
import { useNutritionPreference } from '../../lib/nutritionPreference'
import { useFavorites } from '../../context/useFavorites'
import { useToast } from '../../context/useToast'
import { getRecipeCardStyle } from '../../data/categoryStyles'
import {
  getAverageRating,
  getRecipeReviews,
} from '../../services/reviews'
import type { RecipeRating } from '../../lib/recipeRatings'
import type { SocialProfile } from '../../services/social'
import type { Recipe } from '../../types/recipe'
import { formatMinutes } from '../../lib/kitchenDuration'
import { burstFrom } from '../../lib/playful'

type RecipeCardProps = {
  recipe: Recipe
  // Note agrégée fournie par la page (évite une requête par carte).
  rating?: RecipeRating
  // Profil de l'auteur (fourni par la page ; évite une requête par carte).
  author?: SocialProfile
  onFavoriteChange?: () => void
}

export default function RecipeCard({
  recipe,
  rating,
  author,
  onFavoriteChange,
}: RecipeCardProps) {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const { user } = useAuth()
  const { hasAccess } = useEntitlement()
  const { isFavorite, toggleFavorite } = useFavorites()
  const { showToast } = useToast()
  const { blurNutrition } = useNutritionPreference()

  const [loadingFavorite, setLoadingFavorite] = useState(false)
  const [fetchedRating, setFetchedRating] = useState<RecipeRating | null>(null)

  const totalTime = recipe.prepTime + recipe.cookTime
  const visibleTags = recipe.tags.slice(0, 3)
  const hiddenTagsCount = recipe.tags.length - visibleTags.length

  const displayedFavorite = user ? isFavorite(recipe.id) : false
  const visualStyle = getRecipeCardStyle(recipe.category)

  const nutrition = useMemo(() => getRecipeNutrition(recipe), [recipe])

  const effectiveRating = rating ?? fetchedRating
  const averageRating = effectiveRating?.average ?? 0
  const reviewsCount = effectiveRating?.count ?? 0

  // Repli : si la page ne fournit pas la note, on la charge pour cette carte.
  useEffect(() => {
    let ignore = false

    if (rating) return

    getRecipeReviews(recipe.id)
      .then((reviews) => {
        if (!ignore) {
          setFetchedRating({
            average: getAverageRating(reviews),
            count: reviews.length,
          })
        }
      })
      .catch((error) => {
        console.error(error)
      })

    return () => {
      ignore = true
    }
  }, [recipe.id, rating])

  const favoriteButtonRef = useRef<HTMLButtonElement>(null)

  async function handleFavoriteClick() {
    if (!user) {
      navigate(askAccount('/favorites', pathname + search))
      return
    }

    if (!hasAccess) {
      showToast({
        message: 'Les favoris font partie de l’abonnement.',
        tone: 'info',
      })
      navigate('/premium')
      return
    }

    try {
      setLoadingFavorite(true)

      const newValue = await toggleFavorite(recipe.id)
      if (newValue && favoriteButtonRef.current) {
        burstFrom(favoriteButtonRef.current, ['💖', '❤️', '💕'], 10)
      }

      onFavoriteChange?.()
      showToast({
        message: newValue
          ? 'Recette ajoutée à vos favoris ❤️'
          : 'Recette retirée de vos favoris',
        tone: 'success',
      })
    } catch (error) {
      console.error(error)
      showToast({ message: 'Impossible de modifier le favori.', tone: 'error' })
    } finally {
      setLoadingFavorite(false)
    }
  }

  return (
    <article
      className={`group relative flex h-full flex-col overflow-hidden rounded-card ${visualStyle.cardBg} shadow-card ring-1 ${visualStyle.ring} transition duration-300 hover:-translate-y-1 hover:shadow-lift`}
    >
      <button
        type="button"
        ref={favoriteButtonRef}
        onClick={handleFavoriteClick}
        disabled={loadingFavorite}
        className={`absolute right-3 top-3 z-20 flex h-11 w-11 items-center justify-center rounded-full text-xl shadow-soft transition sm:right-4 sm:top-4 ${
          displayedFavorite
            ? 'bg-bonbon text-espresso hover:bg-bonbon-deep hover:text-white'
            : 'bg-card text-hazel hover:bg-card hover:text-bonbon-deep'
        } disabled:cursor-not-allowed disabled:opacity-60`}
        aria-label={
          displayedFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'
        }
      >
        {displayedFavorite ? '♥' : '♡'}
      </button>

      <Link
        to={`/recipes/${recipe.id}`}
        className="relative z-10 flex h-full flex-col"
      >
        <div
          className={`relative aspect-[4/3] overflow-hidden ${visualStyle.imageBg}`}
        >
          {recipe.imageUrl ? (
            <img
              src={recipe.imageUrl}
              alt={recipe.title}
              loading="lazy"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
            />
          ) : (
            <div className="relative flex h-full items-center justify-center overflow-hidden">

              <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl bg-card text-5xl shadow-md transition duration-300 group-hover:scale-105 sm:h-28 sm:w-28 sm:rounded-3xl sm:text-7xl">
                {recipe.image || '🍽️'}
              </div>
            </div>
          )}

          <div className="absolute inset-x-0 bottom-0 flex flex-wrap gap-1.5 px-3 pb-3 pt-12 sm:gap-2 sm:px-4 sm:pb-4">
            <span
              className={`max-w-[180px] truncate rounded-full ${visualStyle.badgeBg} px-3 py-1 text-xs font-bold ${visualStyle.badgeText} shadow-soft sm:max-w-none`}
            >
              {recipe.category}
            </span>

            <span className="rounded-full bg-card px-3 py-1 text-xs font-bold text-cacao shadow-soft">
              {recipe.difficulty}
            </span>

            {recipe.status !== 'published' && (
              <span className="rounded-full bg-honey-soft px-3 py-1 text-xs font-bold text-cacao shadow-soft">
                {STATUS_BADGES[recipe.status]}
                {recipe.status === 'draft' && recipe.ingredients.length === 0 ? ', à compléter' : ''}
              </span>
            )}

            {reviewsCount > 0 && (
              <span className="rounded-full bg-card px-3 py-1 text-xs font-bold text-honey-deep shadow-soft">
                ★ {averageRating}/5
              </span>
            )}

            {/* Moins de la moitié des ingrédients reconnus : le chiffre tromperait. */}
            {!blurNutrition && nutrition.coverage >= 0.5 && (
              <span className="rounded-full bg-card px-3 py-1 text-xs font-bold text-orange-700 shadow-soft">
                ≈{nutrition.perServing.kcal} kcal
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-1 flex-col p-4 sm:p-5">
          {author ? (
            <div className="mb-1 flex items-center gap-2">
              {author.avatar_url ? (
                <img
                  src={author.avatar_url}
                  alt=""
                  className="h-5 w-5 shrink-0 rounded-full object-cover ring-1 ring-bark"
                />
              ) : (
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-terracotta/15 text-[0.6rem] font-black text-terracotta-deep">
                  {(author.full_name || author.username || '?')
                    .charAt(0)
                    .toUpperCase()}
                </span>
              )}

              <span
                className={`truncate text-[0.7rem] font-bold uppercase tracking-[0.12em] sm:text-xs ${visualStyle.accentText}`}
              >
                {author.full_name || author.username || 'Cuisinier·ère'}
              </span>
            </div>
          ) : (
            <p
              className={`mb-1 text-[0.7rem] font-bold uppercase tracking-[0.12em] sm:text-xs ${visualStyle.accentText}`}
            >
              Recette maison
            </p>
          )}

          <h3 className="line-clamp-2 text-lg leading-snug text-espresso transition group-hover:text-terracotta-deep sm:text-xl">
            {recipe.title}
          </h3>

          <p className="mt-2 text-sm font-medium text-hazel">
            {reviewsCount > 0
              ? `★ ${averageRating} · ${reviewsCount} avis`
              : 'Aucun avis pour le moment'}
          </p>

          <p className="mt-3 line-clamp-2 text-sm leading-6 text-cacao/80">
            {recipe.description || 'Une recette à retrouver dans le carnet.'}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3">
            <div className="px-3 py-3 sm:px-4 rounded-2xl border border-stone-200 bg-stone-50">
              <p className="text-xs font-medium text-hazel">Temps total</p>

              <p className="mt-1 text-sm font-bold text-espresso sm:text-base">
                ⏱️ {totalTime > 0 ? formatMinutes(totalTime) : '—'}
              </p>
            </div>

            <div className="px-3 py-3 sm:px-4 rounded-2xl border border-stone-200 bg-stone-50">
              <p className="text-xs font-medium text-hazel">Portions</p>

              <p className="mt-1 text-sm font-bold text-espresso sm:text-base">
                🍽️ {recipe.servings} pers.
              </p>
            </div>
          </div>

          {recipe.tags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {visibleTags.map((tag) => (
                <span
                  key={tag}
                  className="max-w-full truncate rounded-full bg-card px-3 py-1 text-xs font-semibold text-cacao ring-1 ring-bark"
                >
                  #{tag}
                </span>
              ))}

              {hiddenTagsCount > 0 && (
                <span className="rounded-full bg-card px-3 py-1 text-xs font-semibold text-cacao ring-1 ring-bark">
                  +{hiddenTagsCount}
                </span>
              )}
            </div>
          )}

          <div className="mt-auto flex items-center justify-between pt-5">
            <span className={`text-sm font-bold ${visualStyle.accentText}`}>
              Voir la recette
            </span>

            <span
              className={`flex h-9 w-9 items-center justify-center rounded-full text-lg transition group-hover:translate-x-1 ${visualStyle.arrowBg}`}
            >
              →
            </span>
          </div>
        </div>
      </Link>
    </article>
  )
}
