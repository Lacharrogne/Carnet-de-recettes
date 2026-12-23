import StatCard from '../components/ui/StatCard'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import RecipeCard from '../components/recipes/RecipeCard'
import Alert from '../components/ui/Alert'
import Button from '../components/ui/Button'
import { useDialogs } from '../context/dialogContext'
import EmptyState from '../components/ui/EmptyState'
import Select from '../components/ui/Select'
import { RecipeCardGridSkeleton } from '../components/ui/Skeleton'
import { RECIPE_CATEGORIES } from '../data/recipeOptions'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { getMyRecipes, deleteRecipe } from '../services/recipes'
import type { Recipe, RecipeCategory } from '../types/recipe'

type SortOption = 'recent' | 'name' | 'time' | 'difficulty'

/** Nombre de recettes affichées par page (pagination « Voir plus »). */
const PAGE_SIZE = 12

export default function MyRecipesPage() {
  const { confirm } = useDialogs()
  useDocumentTitle('Mes recettes')
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<RecipeCategory | ''>(
    '',
  )
  const [sort, setSort] = useState<SortOption>('recent')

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

  async function handleDeleteDraft(draft: Recipe) {
    const label = draft.title || 'Sans titre'
    const confirmed = await confirm({
      title: 'Supprimer le brouillon',
      message: `Voulez-vous vraiment supprimer le brouillon « ${label} » ? Cette action est définitive.`,
      confirmLabel: 'Supprimer',
      tone: 'danger',
    })
    if (!confirmed) {
      return
    }

    try {
      await deleteRecipe(draft.id)
      setRecipes((current) => current.filter((r) => r.id !== draft.id))
    } catch (error) {
      console.error(error)
      setErrorMessage('Impossible de supprimer le brouillon.')
    }
  }

  // Brouillons (visibles de l'auteur seul) séparés des recettes publiées.
  const drafts = useMemo(
    () => recipes.filter((recipe) => recipe.status === 'draft'),
    [recipes],
  )

  const publishedRecipes = useMemo(
    () => recipes.filter((recipe) => recipe.status !== 'draft'),
    [recipes],
  )

  const filteredRecipes = useMemo(() => {
    let result = [...publishedRecipes]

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
  }, [publishedRecipes, search, selectedCategory, sort])

  const usedCategoriesCount = useMemo(() => {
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

      {drafts.length > 0 && (
        <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-honey-soft text-2xl">
              📝
            </span>

            <div>
              <h2 className="text-stone-950 text-2xl">Brouillons</h2>
              <p className="text-sm text-stone-600">
                {drafts.length} recette{drafts.length > 1 ? 's' : ''} à terminer,
                visible{drafts.length > 1 ? 's' : ''} de vous seul.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {drafts.map((draft) => (
              <div
                key={draft.id}
                className="group flex items-center gap-3 rounded-2xl bg-honey-soft/40 p-4 ring-1 ring-honey/40 transition hover:bg-honey-soft"
              >
                <Link
                  to={`/recipes/${draft.id}/edit`}
                  className="flex min-w-0 flex-1 items-center gap-3"
                >
                  <span className="text-2xl">{draft.image || '🍽️'}</span>

                  <div className="min-w-0 flex-1">
                    <p className="truncate font-black text-stone-950">
                      {draft.title || 'Sans titre'}
                    </p>

                    <span className="mt-0.5 inline-block rounded-full bg-honey/20 px-2 py-0.5 text-[0.65rem] font-black uppercase tracking-wide text-stone-700">
                      Continuer →
                    </span>
                  </div>
                </Link>

                <button
                  type="button"
                  onClick={() => handleDeleteDraft(draft)}
                  aria-label={`Supprimer le brouillon ${draft.title || 'Sans titre'}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-base text-red-600 ring-1 ring-red-100 transition hover:bg-red-50"
                >
                  🗑️
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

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

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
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
            value={sort}
            onChange={(event) => setSort(event.target.value as SortOption)}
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

      {publishedRecipes.length === 0 ? (
        drafts.length === 0 ? (
          <EmptyState
            emoji="📖"
            title="Aucune recette pour le moment"
            description="Ajoutez votre première recette pour commencer votre carnet."
            action={
              <Button to="/add-recipe">Ajouter ma première recette</Button>
            }
          />
        ) : null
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