import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronDown, Search, X } from 'lucide-react'

import RecipeCard from '../components/recipes/RecipeCard'
import Alert from '../components/ui/Alert'
import Button from '../components/ui/Button'
import EmptyState from '../components/ui/EmptyState'
import Select from '../components/ui/Select'
import SectionHeader from '../components/ui/SectionHeader'
import { RecipeCardGridSkeleton } from '../components/ui/Skeleton'
import CategoryBadge from '../components/recipes/CategoryBadge'
import {
  getCategoryAmbience,
  getCategoryBurst,
  getHomeCardStyle,
} from '../data/categoryStyles'
import { RECIPE_CATEGORIES, RECIPE_DIFFICULTIES } from '../data/recipeOptions'
import RecipeVisibilitySelector from '../components/recipes/RecipeVisibilitySelector'
import { useAuth } from '../context/useAuth'
import { useRecipeVisibility } from '../context/useRecipeVisibility'
import { recipeMatchesVisibility } from '../lib/recipeVisibility'
import {
  filterCatalog,
  MAX_TIME_OPTIONS,
  readCatalogFilters,
  showsResults,
  writeCatalogFilters,
  type CatalogFilters,
  type CatalogSort,
} from '../lib/catalogFilters'
import { ALLERGY_NOTICE, describeToCheck, DIET_OPTIONS, needsAllergyNotice, type DietKey } from '../lib/dietFilters'
import { matchesCategory } from '../lib/recipeFilter'
import { formatMinutes } from '../lib/kitchenDuration'
import { useDebounce } from '../lib/useDebounce'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useCookingHistory } from '../lib/cookingHistory'
import { buildTasteProfile, recommendRecipes } from '../lib/recommendations'
import { useFavorites } from '../context/useFavorites'
import { getRecipesWithMine } from '../services/recipes'
import {
  getFriends,
  getProfilesByUserIds,
  type SocialProfile,
} from '../services/social'
import { averageRatings, pickFeatured, ratingsFromOthers, type RatingRow } from '../lib/recipeRatings'
import { getRatingRows } from '../services/reviews'
import type { Difficulty, Recipe, RecipeCategory } from '../types/recipe'

/** Nombre de recettes affichées par page (pagination « Voir plus »). */
const PAGE_SIZE = 12

export default function RecipesPage() {
  useDocumentTitle('Toutes les recettes')
  const [searchParams, setSearchParams] = useSearchParams()
  const { history: cookingHistory } = useCookingHistory()
  const { isFavorite } = useFavorites()

  const [recipes, setRecipes] = useState<Recipe[]>([])
  // `null` : notes pas encore lues, on ne met rien en avant trop tôt.
  const [ratingRows, setRatingRows] = useState<RatingRow[] | null>(null)
  const ratings = useMemo(() => averageRatings(ratingRows ?? []), [ratingRows])
  const othersRatings = useMemo(() => ratingsFromOthers(ratingRows ?? [], recipes), [ratingRows, recipes])
  const [fetchedAuthors, setFetchedAuthors] = useState<
    Map<string, SocialProfile>
  >(new Map())
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  // Les filtres sont lus dans l'adresse (« ?tri=proteines » vient du sport).
  const filters = useMemo(() => readCatalogFilters(searchParams), [searchParams])
  const { sort, difficulty, maxTime, tags: selectedTags, diets: selectedDiets } = filters
  const [search, setSearch] = useState(filters.search)
  const debouncedSearch = useDebounce(search, 200)
  const cameFromSport = searchParams.get('source') === 'sport'
  const resultsRef = useRef<HTMLDivElement>(null)
  const [showTags, setShowTags] = useState(selectedTags.length > 0)

  const { user } = useAuth()
  const { visibility, setVisibility } = useRecipeVisibility()
  const [fetchedFriends, setFetchedFriends] = useState<SocialProfile[]>([])
  // Un visiteur déconnecté n'a pas d'amis : on le déduit, plutôt que de vider
  // l'état depuis un effet.
  const friends = useMemo(
    () => (user ? fetchedFriends : []),
    [user, fetchedFriends],
  )

  // Vue par défaut réinterprétée « communauté » pour un visiteur non connecté
  // (les modes « mes recettes » / « amis » n'ont alors pas de sens).
  const effectiveVisibility = useMemo(
    () =>
      user ? visibility : ({ mode: 'community', friendId: null } as const),
    [user, visibility],
  )

  const friendIds = useMemo(
    () => new Set(friends.map((friend) => friend.user_id)),
    [friends],
  )

  useEffect(() => {
    if (!user) return

    let ignore = false

    getFriends(user.id)
      .then((data) => {
        if (!ignore) {
          setFetchedFriends(data)
        }
      })
      .catch((error) => {
        console.error(error)
      })

    return () => {
      ignore = true
    }
  }, [user])

  const selectedCategory =
    RECIPE_CATEGORIES.find((category) => category.value === filters.category) ??
    null

  function changeFilters(
    change: Partial<CatalogFilters>,
    { replace = true }: { replace?: boolean } = {},
  ) {
    const next = writeCatalogFilters({ ...filters, search, ...change })
    if (cameFromSport && next.tri) next.source = 'sport'
    setSearchParams(next, { replace })
  }

  // L'adresse a changé sans passer par le champ (menu, bouton retour).
  const [knownSearch, setKnownSearch] = useState(filters.search)
  if (knownSearch !== filters.search) {
    setKnownSearch(filters.search)
    if (filters.search !== debouncedSearch) setSearch(filters.search)
  }

  // La recherche rejoint l'adresse une fois la frappe terminée.
  const writtenSearch = useRef(filters.search)
  useEffect(() => {
    if (debouncedSearch === writtenSearch.current) return
    writtenSearch.current = debouncedSearch
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (debouncedSearch.trim()) next.set('q', debouncedSearch)
        else next.delete('q')
        return next
      },
      { replace: true },
    )
  }, [debouncedSearch, setSearchParams])

  useEffect(() => {
    let ignore = false

    getRecipesWithMine()
      .then((data) => {
        if (!ignore) {
          setRecipes(data)
        }
      })
      .catch((error) => {
        if (!ignore) {
          console.error(error)
          setErrorMessage('Impossible de charger les recettes.')
        }
      })
      .finally(() => {
        if (!ignore) {
          setLoading(false)
        }
      })

    return () => {
      ignore = true
    }
  }, [])

  useEffect(() => {
    if (recipes.length === 0) return

    let ignore = false

    getRatingRows(recipes.map((recipe) => recipe.id))
      .then((rows) => {
        if (!ignore) setRatingRows(rows)
      })
      .catch((error) => {
        console.error(error)
        if (!ignore) setRatingRows([])
      })

    return () => {
      ignore = true
    }
  }, [recipes])

  // Charge les profils auteurs des recettes affichées (une seule requête).
  useEffect(() => {
    const authorIds = Array.from(
      new Set(
        recipes
          .map((recipe) => recipe.userId)
          .filter((id): id is string => Boolean(id)),
      ),
    )

    if (authorIds.length === 0) return

    let ignore = false

    getProfilesByUserIds(authorIds)
      .then((profiles) => {
        if (!ignore) {
          setFetchedAuthors(
            new Map(profiles.map((profile) => [profile.user_id, profile])),
          )
        }
      })
      .catch((error) => {
        console.error(error)
      })

    return () => {
      ignore = true
    }
  }, [recipes])

  // Aucune recette avec auteur → aucune fiche auteur : on le déduit plutôt
  // que de vider l'état depuis un effet.
  const authors = useMemo(() => {
    const hasAuthor = recipes.some((recipe) => Boolean(recipe.userId))
    return hasAuthor ? fetchedAuthors : new Map<string, SocialProfile>()
  }, [recipes, fetchedAuthors])

  // Le choix « Communauté / Mes recettes / Amis » s'applique à toute la page.
  const shownRecipes = useMemo(() => {
    if (effectiveVisibility.mode === 'community') return recipes
    return recipes.filter((recipe) =>
      recipeMatchesVisibility(
        recipe,
        effectiveVisibility,
        user?.id ?? null,
        friendIds,
      ),
    )
  }, [recipes, effectiveVisibility, user, friendIds])

  const categoriesWithCount = useMemo(
    () =>
      RECIPE_CATEGORIES.map((category) => ({
        ...category,
        count: shownRecipes.filter((recipe) =>
          matchesCategory(recipe, category.value),
        ).length,
      })),
    [shownRecipes],
  )

  // Tags réellement présents dans les recettes (pour des filtres pertinents).
  const availableTags = useMemo(() => {
    const tagSet = new Set<string>()

    shownRecipes.forEach((recipe) => {
      recipe.tags.forEach((tag) => tagSet.add(tag))
    })
    // Un tag choisi reste affiché, sinon on ne pourrait plus l'enlever.
    selectedTags.forEach((tag) => tagSet.add(tag))

    return Array.from(tagSet).sort((a, b) => a.localeCompare(b, 'fr'))
  }, [shownRecipes, selectedTags])

  const { sure: filteredRecipes, toCheck: recipesToCheck } = useMemo(
    () => filterCatalog(shownRecipes, { ...filters, search: debouncedSearch }, othersRatings),
    [shownRecipes, filters, debouncedSearch, othersRatings],
  )

  const showResults =
    showsResults({ ...filters, search: debouncedSearch }) ||
    effectiveVisibility.mode !== 'community'

  const featured = useMemo(() => pickFeatured(shownRecipes, othersRatings), [shownRecipes, othersRatings])

  // « Pour toi » : recommandations basées sur les favoris et l'historique.
  const recommendedRecipes = useMemo(() => {
    const favoriteRecipes = recipes.filter((recipe) => isFavorite(recipe.id))
    const cookedRecipes = recipes.filter(
      (recipe) => (cookingHistory[String(recipe.id)]?.count ?? 0) > 0,
    )

    const likedRecipes = [
      ...favoriteRecipes.map((recipe) => ({ recipe, weight: 2 })),
      ...cookedRecipes.map((recipe) => ({
        recipe,
        weight: Math.min(cookingHistory[String(recipe.id)]?.count ?? 1, 3),
      })),
    ]

    const profile = buildTasteProfile(likedRecipes)
    const excludeIds = new Set(
      [...favoriteRecipes, ...cookedRecipes].map((recipe) => recipe.id),
    )

    return recommendRecipes(recipes, profile, excludeIds, 6)
  }, [recipes, cookingHistory, isFavorite])

  // « Tes recettes fétiches » : les plus cuisinées (historique local).
  const favoriteCookedRecipes = useMemo(() => {
    return recipes
      .filter((recipe) => (cookingHistory[String(recipe.id)]?.count ?? 0) > 0)
      .sort(
        (a, b) =>
          (cookingHistory[String(b.id)]?.count ?? 0) -
          (cookingHistory[String(a.id)]?.count ?? 0),
      )
      .slice(0, 3)
  }, [recipes, cookingHistory])

  function toggleDiet(diet: DietKey) {
    changeFilters({
      diets: selectedDiets.includes(diet)
        ? selectedDiets.filter((value) => value !== diet)
        : [...selectedDiets, diet],
    })
  }

  // Pagination : on réinitialise le nombre visible dès qu'un filtre change
  // (ajustement d'état pendant le rendu, sans effet).
  const filtersKey = [
    JSON.stringify(writeCatalogFilters({ ...filters, search: debouncedSearch })),
    effectiveVisibility.mode,
    effectiveVisibility.friendId,
  ].join('|')

  const [paginationKey, setPaginationKey] = useState(filtersKey)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [visibleToCheck, setVisibleToCheck] = useState(PAGE_SIZE)

  if (paginationKey !== filtersKey) {
    setPaginationKey(filtersKey)
    setVisibleCount(PAGE_SIZE)
    setVisibleToCheck(PAGE_SIZE)
  }

  const visibleRecipes = filteredRecipes.slice(0, visibleCount)
  const remainingCount = filteredRecipes.length - visibleRecipes.length

  const activeCategoryAmbience = selectedCategory
    ? getCategoryAmbience(selectedCategory.label)
    : null

  const wallpaperEmojis = activeCategoryAmbience
    ? Array.from(
        { length: 56 },
        (_, index) =>
          activeCategoryAmbience.emojis[
            index % activeCategoryAmbience.emojis.length
          ],
      )
    : []

  function resetFilters() {
    setSearch('')
    writtenSearch.current = ''
    setSearchParams({})
    setVisibility({ mode: 'community', friendId: null })
  }

  function toggleTag(tag: string) {
    changeFilters({
      tags: selectedTags.includes(tag)
        ? selectedTags.filter((value) => value !== tag)
        : [...selectedTags, tag],
    })
  }

  if (loading) {
    return (
      <section className="space-y-8 sm:space-y-10">
        <RecipeCardGridSkeleton count={6} />
      </section>
    )
  }

  return (
    <section className="space-y-8 sm:space-y-10">
      <div className="pop-hero">
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-[0.9fr_1fr] lg:items-center">
          <div>
            <p className="pop-eyebrow">Le carnet</p>

            <h1 className="pop-title">
              Trouver une recette
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-7 text-stone-600 sm:mt-6 sm:text-lg sm:leading-8">
              Cherchez par nom, ingrédient ou catégorie, puis retrouvez
              rapidement tous les petits plats de la maison.
            </p>
          </div>

          <div className="p-4 sm:p-6 rounded-2xl border border-stone-200 bg-stone-50">
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-hazel" />

              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Rechercher une recette"
                placeholder="Exemple : tarte, poulet, chocolat..."
                className="pop-field pl-12 pr-12"
              />

              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Effacer la recherche"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-hazel transition hover:bg-linen hover:text-cacao"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {user && (
              <div className="mt-4">
                <RecipeVisibilitySelector
                  friends={friends}
                  variant="compact"
                />
              </div>
            )}

            <div className="mt-4 p-4 rounded-2xl border border-stone-200 bg-white">
              <p className="mb-2 text-xs font-black uppercase tracking-wide text-orange-700">
                Régime <span className="font-semibold normal-case">(estimé)</span>
              </p>

              <div className="flex flex-wrap gap-2">
                {DIET_OPTIONS.map((option) => {
                  const active = selectedDiets.includes(option.key)

                  return (
                    <button
                      key={option.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleDiet(option.key)}
                      className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold transition ${
                        active
                          ? 'border-bark bg-sage text-espresso shadow-sm'
                          : 'border-bark bg-white text-stone-700 hover:border-bark hover:bg-orange-50'
                      }`}
                    >
                      <span aria-hidden="true">{option.emoji}</span>
                      {option.label}
                    </button>
                  )
                })}
              </div>

              {(needsAllergyNotice(selectedDiets) || /gluten|lactose/i.test(debouncedSearch)) && (
                <Alert tone="warning" className="mt-3">
                  {ALLERGY_NOTICE}
                </Alert>
              )}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
              <Select
                value={selectedCategory?.value ?? ''}
                onChange={(event) =>
                  changeFilters({
                    category: (event.target.value || null) as RecipeCategory | null,
                  })
                }
                aria-label="Filtrer par catégorie"
              >
                <option value="">Toutes les catégories</option>

                {RECIPE_CATEGORIES.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </Select>

              <Select
                value={difficulty ?? ''}
                onChange={(event) =>
                  changeFilters({
                    difficulty: (event.target.value || null) as Difficulty | null,
                  })
                }
                aria-label="Filtrer par difficulté"
              >
                <option value="">Toutes difficultés</option>

                {RECIPE_DIFFICULTIES.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </Select>

              <Select
                value={maxTime}
                onChange={(event) =>
                  changeFilters({ maxTime: Number(event.target.value) })
                }
                aria-label="Filtrer par temps maximum"
              >
                <option value={0}>Tous les temps</option>

                {MAX_TIME_OPTIONS.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {`${formatMinutes(minutes)} maximum`}
                  </option>
                ))}
              </Select>

              <Select
                value={sort ?? 'name'}
                onChange={(event) =>
                  changeFilters({ sort: event.target.value as CatalogSort })
                }
                aria-label="Trier les recettes"
              >
                <option value="popular">Les plus populaires</option>
                <option value="recent">Les plus récentes</option>
                <option value="name">Trier par nom</option>
                <option value="time">Temps le plus court</option>
                <option value="difficulty">Difficulté</option>
                <option value="protein">Riches en protéines</option>
              </Select>
            </div>

            {availableTags.length > 0 && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => setShowTags((current) => !current)}
                  aria-expanded={showTags}
                  className="flex w-full items-center justify-between rounded-2xl ring-1 ring-bark bg-cream-input px-4 py-3 text-sm font-bold text-stone-600 transition hover:border-orange-300 hover:text-orange-700 sm:px-5"
                >
                  <span>
                    Filtrer par tag
                    {selectedTags.length > 0 && (
                      <span className="ml-2 rounded-full bg-orange-500 px-2 py-0.5 text-xs font-bold text-espresso">
                        {selectedTags.length}
                      </span>
                    )}
                  </span>

                  <ChevronDown
                    className={`h-5 w-5 shrink-0 transition ${
                      showTags ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {showTags && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {availableTags.map((tag) => {
                      const active = selectedTags.includes(tag)

                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTag(tag)}
                          aria-pressed={active}
                          className={`rounded-full border px-3 py-1.5 text-sm font-bold transition ${
                            active
                              ? 'border-orange-500 bg-orange-500 text-espresso shadow-sm'
                              : 'border-bark bg-cream-input text-stone-600 hover:border-orange-300 hover:text-orange-700'
                          }`}
                        >
                          {tag}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Sur téléphone, les résultats sont sous les filtres : on le dit. */}
            {showResults && (
              <button
                type="button"
                aria-live="polite"
                onClick={() =>
                  resultsRef.current?.scrollIntoView({ behavior: 'smooth' })
                }
                className="pop-btn pop-btn-primary mt-4 w-full lg:hidden"
              >
                {filteredRecipes.length > 0
                  ? `Voir ${filteredRecipes.length > 1 ? `les ${filteredRecipes.length} recettes` : 'la recette'}${
                      recipesToCheck.length > 0 ? ` et ${recipesToCheck.length} à vérifier` : ''
                    } ↓`
                  : recipesToCheck.length > 0
                    ? `Voir ${recipesToCheck.length > 1 ? `les ${recipesToCheck.length} recettes` : 'la recette'} à vérifier ↓`
                    : 'Aucune recette trouvée'}
              </button>
            )}
          </div>
        </div>
      </div>

      {cameFromSport && sort === 'protein' && (
        <Alert tone="success" icon={<span aria-hidden="true">💪</span>}>
          Belle séance&nbsp;! Pour bien récupérer, voici d’abord les recettes les
          plus riches en protéines (estimation par portion).
        </Alert>
      )}

      {errorMessage && <Alert tone="error">{errorMessage}</Alert>}

      {!showResults && recommendedRecipes.length >= 3 && (
        <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <SectionHeader
            className="mb-6 sm:mb-8"
            eyebrow="Pour vous"
            title="Sélection personnalisée"
            subtitle="Choisies d'après vos favoris et les recettes que vous cuisinez."
          />

          <div className="grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
            {recommendedRecipes.map((recipe) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                rating={ratings.get(recipe.id)}
              />
            ))}
          </div>
        </div>
      )}

      {!showResults && favoriteCookedRecipes.length > 0 && (
        <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <SectionHeader
            className="mb-6 sm:mb-8"
            eyebrow="Vos habitudes"
            title="Vos recettes fétiches"
            subtitle="Celles que vous cuisinez le plus souvent."
          />

          <div className="grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
            {favoriteCookedRecipes.map((recipe) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                rating={ratings.get(recipe.id)}
              />
            ))}
          </div>
        </div>
      )}

      {!showResults && featured.recipes.length > 0 && (
        <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          {ratingRows === null ? (
            <RecipeCardGridSkeleton count={featured.recipes.length} />
          ) : (
            <>
              {featured.kind === 'topRated' ? (
                <SectionHeader
                  className="mb-6 sm:mb-8"
                  eyebrow="Tendances"
                  title="Les mieux notées du moment"
                  subtitle="Au moins trois avis, sans compter celui de l’auteur."
                />
              ) : (
                <SectionHeader
                  className="mb-6 sm:mb-8"
                  eyebrow="À découvrir"
                  title="Dernières recettes publiées"
                  subtitle="Les plus récentes du carnet, celles avec photo d’abord."
                />
              )}

              <div className="grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
                {featured.recipes.map((recipe) => (
                  <RecipeCard
                    key={recipe.id}
                    recipe={recipe}
                    rating={(featured.kind === 'topRated' ? othersRatings : ratings).get(recipe.id)}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {!showResults && (
        <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <SectionHeader
            className="mb-6 sm:mb-8"
            eyebrow="Catégories"
            title="Parcourir par grandes familles"
            subtitle="Choisissez une famille, ou parcourez le carnet en entier."
            action={
              <Button
                type="button"
                variant="secondary"
                onClick={() => changeFilters({ all: true }, { replace: false })}
              >
                Voir toutes les recettes ({shownRecipes.length})
              </Button>
            }
          />

          <div className="grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
            {categoriesWithCount.map((category, index) => {
              const visualStyle = getHomeCardStyle(category.label, index)

              return (
                <button
                  key={category.value}
                  type="button"
                  data-burst={getCategoryBurst(category.label)}
                  data-burst-count="16"
                  onClick={() =>
                    changeFilters({ category: category.value }, { replace: false })
                  }
                  className={`group relative flex flex-col overflow-hidden rounded-3xl border ${visualStyle.border} ${visualStyle.cardBg} p-5 text-left shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-card sm:rounded-3xl sm:p-6`}
                >

                  <div className="relative z-10 flex flex-1 flex-col">
                    <span
                      className={`absolute right-0 top-0 shrink-0 rounded-full ${visualStyle.badgeBg} px-3 py-2 text-xs font-bold ${visualStyle.badgeText} sm:px-4 sm:text-sm`}
                    >
                      {category.count} recette
                      {category.count > 1 ? 's' : ''}
                    </span>

                    <div className="mb-4 flex justify-center pt-1 sm:mb-5">
                      <CategoryBadge
                        image={category.image}
                        emoji={category.emoji}
                        label={category.label}
                        className="h-52 w-52 drop-shadow-sm transition duration-300 group-hover:-rotate-2 group-hover:scale-105 sm:h-64 sm:w-64"
                        emojiClassName="flex items-center justify-center text-7xl"
                      />
                    </div>

                    <h3 className="mb-3 flex min-h-[3.5rem] items-start text-stone-950 sm:min-h-[4rem] text-xl">
                      {category.label}
                    </h3>

                    <p className={`leading-7 ${visualStyle.subtleText}`}>
                      {category.description}
                    </p>

                    <div className="mt-auto flex items-center justify-between border-t border-black/5 pt-4">
                      <span className={`font-bold ${visualStyle.accentText}`}>
                        Voir les recettes
                      </span>

                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-full ${visualStyle.badgeBg} ${visualStyle.badgeText} transition group-hover:translate-x-1`}
                      >
                        →
                      </span>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {showResults && (
        <div
          ref={resultsRef}
          className={`scroll-mt-24 relative overflow-hidden rounded-3xl shadow-sm bg-white p-5 md:p-6 ${
            activeCategoryAmbience
              ? `${activeCategoryAmbience.pageBg} ${activeCategoryAmbience.ring}`
              : 'bg-white ring-bark'
          }`}
        >
          {activeCategoryAmbience && (
            <>

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.18] sm:opacity-[0.26]"
              >
                <div className="grid h-full min-h-[460px] grid-cols-4 gap-x-8 gap-y-8 px-4 py-6 sm:min-h-[560px] sm:grid-cols-5 sm:gap-x-10 sm:gap-y-10 md:grid-cols-6 lg:grid-cols-7 xl:grid-cols-8">
                  {wallpaperEmojis.map((emoji, index) => (
                    <div
                      key={`${emoji}-${index}`}
                      className={`flex items-center justify-center text-2xl sm:text-3xl md:text-4xl ${
                        index % 2 === 0 ? 'translate-y-3' : '-translate-y-3'
                      } ${
                        index % 3 === 0
                          ? 'rotate-[-10deg]'
                          : index % 3 === 1
                            ? 'rotate-[8deg]'
                            : 'rotate-[-4deg]'
                      }`}
                    >
                      <span className="select-none">{emoji}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pointer-events-none absolute inset-0 bg-white/35" />
            </>
          )}

          <div className="relative z-10">
            <SectionHeader
              className="mb-6 sm:mb-8"
              eyebrowClassName={
                activeCategoryAmbience?.accentText ?? 'text-orange-600'
              }
              eyebrow={
                selectedCategory
                  ? selectedCategory.label
                  : filters.all && !debouncedSearch.trim()
                    ? 'Le carnet entier'
                    : 'Recherche rapide'
              }
              title={
                selectedCategory
                  ? `Recettes : ${selectedCategory.label}`
                  : 'Résultats'
              }
              subtitle={`${filteredRecipes.length} recette${
                filteredRecipes.length > 1 ? 's' : ''
              } trouvée${filteredRecipes.length > 1 ? 's' : ''}${
                recipesToCheck.length > 0 ? `, ${recipesToCheck.length} à vérifier` : ''
              }`}
              action={
                <button
                  type="button"
                  onClick={resetFilters}
                  className={`w-full rounded-full border px-6 py-3 font-bold transition sm:w-fit ${
                    activeCategoryAmbience
                      ? `border-white/70 bg-white ${activeCategoryAmbience.buttonText} ${activeCategoryAmbience.buttonHover}`
                      : 'border-bark bg-white text-orange-700 hover:bg-orange-50'
                  }`}
                >
                  Revenir aux catégories
                </button>
              }
            />

            {filteredRecipes.length === 0 && recipesToCheck.length > 0 ? (
              <p className="font-semibold text-stone-700">
                Aucune recette ne convient sans réserve.
              </p>
            ) : filteredRecipes.length === 0 ? (
              <EmptyState
                tone="honey"
                emoji="🔍"
                title="Aucune recette trouvée"
                description="Essayez d’élargir vos filtres (catégorie, difficulté, temps, tags) ou une autre recherche."
                action={
                  <Button type="button" onClick={resetFilters} size="lg">
                    Réinitialiser les filtres
                  </Button>
                }
              />
            ) : (
              <>
                <div className="grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {visibleRecipes.map((recipe) => (
                    <RecipeCard
                      key={recipe.id}
                      recipe={recipe}
                      rating={ratings.get(recipe.id)}
                      author={
                        recipe.userId
                          ? authors.get(recipe.userId)
                          : undefined
                      }
                    />
                  ))}
                </div>

                {remainingCount > 0 && (
                  <div className="mt-8 flex justify-center">
                    <Button
                      type="button"
                      variant="secondary"
                      size="lg"
                      onClick={() =>
                        setVisibleCount((current) => current + PAGE_SIZE)
                      }
                    >
                      Voir plus de recettes ({remainingCount} restante
                      {remainingCount > 1 ? 's' : ''})
                    </Button>
                  </div>
                )}
              </>
            )}

            {recipesToCheck.length > 0 && (
              <section aria-labelledby="a-verifier" className="mt-10">
                <h3 id="a-verifier" className="text-2xl text-stone-950">
                  À vérifier
                </h3>
                <p className="mt-1 max-w-2xl leading-7 text-stone-700">
                  Au moins un ingrédient est un produit transformé, ou n’est pas reconnu. Lisez les étiquettes avant de
                  cuisiner.
                </p>

                <div className="mt-5 grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {recipesToCheck.slice(0, visibleToCheck).map(({ recipe, toCheck }) => (
                    <div key={recipe.id} className="flex min-w-0 flex-col gap-3">
                      <Alert tone="warning">{describeToCheck(toCheck)}</Alert>
                      <RecipeCard
                        recipe={recipe}
                        rating={ratings.get(recipe.id)}
                        author={recipe.userId ? authors.get(recipe.userId) : undefined}
                      />
                    </div>
                  ))}
                </div>

                {recipesToCheck.length > visibleToCheck && (
                  <div className="mt-8 flex justify-center">
                    <Button
                      type="button"
                      variant="secondary"
                      size="lg"
                      onClick={() => setVisibleToCheck((current) => current + PAGE_SIZE)}
                    >
                      Voir plus de recettes à vérifier ({recipesToCheck.length - visibleToCheck})
                    </Button>
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
