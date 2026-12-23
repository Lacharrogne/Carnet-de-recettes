import StatCard from '../components/ui/StatCard'
import { useEffect, useMemo, useState } from 'react'
import RecipeCard from '../components/recipes/RecipeCard'
import Alert from '../components/ui/Alert'
import Button from '../components/ui/Button'
import EmptyState from '../components/ui/EmptyState'
import Select from '../components/ui/Select'
import { RecipeCardGridSkeleton } from '../components/ui/Skeleton'
import { RECIPE_CATEGORIES } from '../data/recipeOptions'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { getFavoriteRecipes } from '../services/favorites'
import type { Recipe, RecipeCategory } from '../types/recipe'

type SortOption = 'recent' | 'name' | 'time' | 'difficulty'

/** Nombre de recettes affichées par page (pagination « Voir plus »). */
const PAGE_SIZE = 12

export default function FavoritesPage() {
  useDocumentTitle('Mes favoris')
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<RecipeCategory | ''>(
    '',
  )
  const [sort, setSort] = useState<SortOption>('recent')

  function refreshFavorites() {
    setLoading(true)
    setErrorMessage('')
    setRefreshKey((currentValue) => currentValue + 1)
  }

  useEffect(() => {
    let ignore = false

    getFavoriteRecipes()
      .then((data) => {
        if (!ignore) {
          setRecipes(data)
        }
      })
      .catch((error) => {
        if (!ignore) {
          console.error(error)
          setErrorMessage('Impossible de charger vos favoris.')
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
  }, [refreshKey])

  const filteredRecipes = useMemo(() => {
    let result = [...recipes]

    if (selectedCategory) {
      result = result.filter((recipe) => recipe.category === selectedCategory)
    }

    if (search.trim()) {
      const normalizedSearch = search.toLowerCase().trim()

      result = result.filter((recipe) => {
        const titleMatch = recipe.title.toLowerCase().includes(normalizedSearch)

        const descriptionMatch = recipe.description
          .toLowerCase()
          .includes(normalizedSearch)

        const categoryMatch = recipe.category
          .toLowerCase()
          .includes(normalizedSearch)

        const tagMatch = recipe.tags.some((tag) =>
          tag.toLowerCase().includes(normalizedSearch),
        )

        const ingredientMatch = recipe.ingredients.some((ingredient) =>
          ingredient.toLowerCase().includes(normalizedSearch),
        )

        return (
          titleMatch ||
          descriptionMatch ||
          categoryMatch ||
          tagMatch ||
          ingredientMatch
        )
      })
    }

    if (sort === 'recent') {
      result.sort((a, b) => b.id - a.id)
    }

    if (sort === 'name') {
      result.sort((a, b) => a.title.localeCompare(b.title))
    }

    if (sort === 'time') {
      result.sort(
        (a, b) => a.prepTime + a.cookTime - (b.prepTime + b.cookTime),
      )
    }

    if (sort === 'difficulty') {
      const difficultyOrder = {
        Facile: 1,
        Moyen: 2,
        Difficile: 3,
      }

      result.sort(
        (a, b) => difficultyOrder[a.difficulty] - difficultyOrder[b.difficulty],
      )
    }

    return result
  }, [recipes, search, selectedCategory, sort])

  const favoriteCategoriesCount = useMemo(() => {
    return new Set(recipes.map((recipe) => recipe.category)).size
  }, [recipes])

  const hasActiveFilters = search.trim().length > 0 || selectedCategory !== ''

  // Pagination : on réinitialise le nombre visible dès qu'un filtre change
  // (ajustement d'état pendant le rendu, sans effet).
  const filtersKey = `${search.trim().toLowerCase()}|${selectedCategory}|${sort}`
  const [paginationKey, setPaginationKey] = useState(filtersKey)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

  if (paginationKey !== filtersKey) {
    setPaginationKey(filtersKey)
    setVisibleCount(PAGE_SIZE)
  }

  const visibleRecipes = filteredRecipes.slice(0, visibleCount)
  const remainingCount = filteredRecipes.length - visibleRecipes.length

  function resetFilters() {
    setSearch('')
    setSelectedCategory('')
    setSort('recent')
  }

  if (loading) {
    return (
      <section className="space-y-8">
        <RecipeCardGridSkeleton count={3} />
      </section>
    )
  }

  return (
    <section className="space-y-8">
      <div className="pop-hero">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-5">

            <div>
              <p className="pop-eyebrow">Espace personnel</p>

              <h1 className="pop-title mt-2">
                Mes favoris
              </h1>

              <p className="mt-3 max-w-2xl leading-7 text-stone-600">
                Retrouvez les recettes que vous avez gardées de côté pour les refaire
                plus tard, les partager ou préparer vos repas.
              </p>
            </div>
          </div>

          <Button to="/recipes" className="w-fit">
            Explorer les recettes
          </Button>
        </div>
      </div>

      {errorMessage && <Alert tone="error">{errorMessage}</Alert>}

      <div className="grid grid-cols-3 gap-2 md:gap-4">
        <StatCard
          title="Total"
          value={recipes.length}
          description={<>recette{recipes.length > 1 ? 's' : ''} favorite
            {recipes.length > 1 ? 's' : ''}</>}
          icon="❤️"
          variant="amber"
        />

        <StatCard
          title="Résultats"
          value={filteredRecipes.length}
          description={<>recette{filteredRecipes.length > 1 ? 's' : ''} affichée
            {filteredRecipes.length > 1 ? 's' : ''}</>}
          icon="🔎"
          variant="emerald"
        />

        <StatCard
          title="Catégories favorites"
          value={favoriteCategoriesCount}
          description={<>sur {RECIPE_CATEGORIES.length} catégories</>}
          icon="🧺"
          variant="violet"
        />
      </div>

      <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
        <div className="mb-5">
          <p className="pop-eyebrow">Recherche</p>

          <h2 className="mt-1 text-stone-950 text-2xl">
            Filtrer mes recettes favorites
          </h2>

          <p className="mt-2 text-stone-600">
            Cherchez une recette par nom, ingrédient, tag ou catégorie.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Rechercher dans mes favoris"
            placeholder="Rechercher dans mes favoris..."
            className="pop-field"
          />

          <Select
            value={selectedCategory}
            onChange={(event) =>
              setSelectedCategory(event.target.value as RecipeCategory | '')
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
            value={sort}
            onChange={(event) => setSort(event.target.value as SortOption)}
            aria-label="Trier les favoris"
          >
            <option value="recent">Plus récentes</option>
            <option value="name">Trier par nom</option>
            <option value="time">Temps le plus court</option>
            <option value="difficulty">Difficulté</option>
          </Select>
        </div>

        {hasActiveFilters && (
          <Button
            type="button"
            variant="secondary"
            onClick={resetFilters}
            className="mt-4"
          >
            Réinitialiser les filtres
          </Button>
        )}
      </div>

      {recipes.length === 0 ? (
        <EmptyState
          emoji="❤️"
          tone="plum"
          title="Aucune recette favorite pour le moment"
          description="Ajoutez des recettes en favori avec le bouton cœur pour les retrouver ici facilement."
          action={<Button to="/recipes">Explorer les recettes</Button>}
        />
      ) : filteredRecipes.length === 0 ? (
        <EmptyState
          emoji="🔎"
          title="Aucun favori trouvé"
          description="Essayez une autre recherche ou une autre catégorie."
          action={
            <Button type="button" onClick={resetFilters}>
              Voir tous mes favoris
            </Button>
          }
        />
      ) : (
        <div>
          <div className="mb-6">
            <p className="pop-eyebrow">Recettes gardées</p>

            <h2 className="mt-1 text-stone-950 text-2xl">
              Mes recettes favorites
            </h2>

            <p className="mt-2 text-stone-600">
              {filteredRecipes.length} recette
              {filteredRecipes.length > 1 ? 's' : ''} affichée
              {filteredRecipes.length > 1 ? 's' : ''}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {visibleRecipes.map((recipe) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                onFavoriteChange={refreshFavorites}
              />
            ))}
          </div>

          {remainingCount > 0 && (
            <div className="mt-8 flex justify-center">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={() => setVisibleCount((current) => current + PAGE_SIZE)}
              >
                Voir plus de recettes ({remainingCount} restante
                {remainingCount > 1 ? 's' : ''})
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}