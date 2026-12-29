import { filterAndSortRecipes, type RecipeSort } from '../lib/recipeFilter'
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
import { getMyRecipes } from '../services/recipes'
import type { Recipe, RecipeCategory, RecipeStatus } from '../types/recipe'


/** Nombre de recettes affichées par page (pagination « Voir plus »). */
const PAGE_SIZE = 12

export default function MyRecipesPage() {
  useDocumentTitle('Mes recettes')
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<RecipeCategory | ''>(
    '',
  )
  const [selectedStatus, setSelectedStatus] = useState<RecipeStatus | ''>('')
  const [sort, setSort] = useState<RecipeSort>('recent')

  useEffect(() => {
    let ignore = false

    getMyRecipes()
      .then((data) => {
        if (!ignore) {
          setRecipes(data)
        }
      })
      .catch((error) => {
        if (!ignore) {
          console.error(error)
          setErrorMessage('Impossible de charger vos recettes.')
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

  const filteredRecipes = useMemo(
    () =>
      filterAndSortRecipes(
        recipes.filter((recipe) => !selectedStatus || recipe.status === selectedStatus),
        { search, category: selectedCategory, sort },
      ),
    [recipes, search, selectedCategory, selectedStatus, sort],
  )

  const usedCategoriesCount = useMemo(() => {
    return new Set(recipes.map((recipe) => recipe.category)).size
  }, [recipes])

  const hasActiveFilters = search.trim().length > 0 || selectedCategory !== '' || selectedStatus !== ''

  // Pagination : on réinitialise le nombre visible dès qu'un filtre change
  // (ajustement d'état pendant le rendu, sans effet).
  const filtersKey = `${search.trim().toLowerCase()}|${selectedCategory}|${selectedStatus}|${sort}`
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
    setSelectedStatus('')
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
                Mes recettes
              </h1>

              <p className="mt-3 max-w-2xl leading-7 text-stone-600">
                Retrouvez toutes les recettes que vous avez ajoutées dans votre carnet,
                pour les modifier, les compléter ou les refaire facilement.
              </p>
            </div>
          </div>

          <Button to="/add-recipe" className="w-fit">
            + Ajouter une recette
          </Button>
        </div>
      </div>

      {errorMessage && <Alert tone="error">{errorMessage}</Alert>}

      <div className="grid grid-cols-3 gap-2 md:gap-4">
        <StatCard
          title="Total"
          value={recipes.length}
          description={<>recette{recipes.length > 1 ? 's' : ''} créée
            {recipes.length > 1 ? 's' : ''}</>}
          icon="🍲"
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
          title="Catégories utilisées"
          value={usedCategoriesCount}
          description={<>sur {RECIPE_CATEGORIES.length} catégories</>}
          icon="🧺"
          variant="violet"
        />
      </div>

      <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
        <div className="mb-5">
          <p className="pop-eyebrow">Recherche</p>

          <h2 className="mt-1 text-stone-950 text-2xl">
            Filtrer mes recettes
          </h2>

          <p className="mt-2 text-stone-600">
            Cherchez une recette par nom, ingrédient, tag ou catégorie.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Rechercher dans mes recettes"
            placeholder="Rechercher dans mes recettes..."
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
            value={selectedStatus}
            onChange={(event) => setSelectedStatus(event.target.value as RecipeStatus | '')}
            aria-label="Filtrer par visibilité"
          >
            <option value="">Toutes les visibilités</option>
            <option value="draft">Privées</option>
            <option value="friends">Amis</option>
            <option value="published">Partagées avec tous</option>
          </Select>

          <Select
            value={sort}
            onChange={(event) => setSort(event.target.value as RecipeSort)}
            aria-label="Trier mes recettes"
          >
            <option value="recent">Plus récentes</option>
            <option value="name">Trier par nom</option>
            <option value="time">Temps le plus court</option>
            <option value="difficulty">Difficulté</option>
          </Select>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="pop-btn pop-btn-secondary mt-4"
          >
            Réinitialiser les filtres
          </button>
        )}
      </div>

      {recipes.length === 0 ? (
          <EmptyState
            mipop={{ nom: 'chef', pose: 'surprise' }}
            title="Votre carnet attend sa première recette"
            description="Ajoutez votre première recette pour commencer votre carnet."
            action={
              <Button to="/add-recipe">Ajouter ma première recette</Button>
            }
          />
      ) : filteredRecipes.length === 0 ? (
        <EmptyState
          emoji="🔎"
          title="Aucune recette trouvée"
          description="Essayez une autre recherche ou une autre catégorie."
          action={
            <Button type="button" onClick={resetFilters}>
              Voir toutes mes recettes
            </Button>
          }
        />
      ) : (
        <div>
          <div className="mb-6">
            <p className="pop-eyebrow">Carnet personnel</p>

            <h2 className="mt-1 text-stone-950 text-2xl">
              Recettes ajoutées
            </h2>

            <p className="mt-2 text-stone-600">
              {filteredRecipes.length} recette
              {filteredRecipes.length > 1 ? 's' : ''} affichée
              {filteredRecipes.length > 1 ? 's' : ''}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {visibleRecipes.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} />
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