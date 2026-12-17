import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import PrintableRecipeSheet from '../components/recipes/PrintableRecipeSheet'
import RecipeCard from '../components/recipes/RecipeCard'
import RecipeReviews from '../components/reviews/RecipeReviews'
import RecipeSeo from '../components/recipes/RecipeSeo'
import Alert from '../components/ui/Alert'
import Button from '../components/ui/Button'
import { useDialogs } from '../context/dialogContext'
import Select from '../components/ui/Select'
import { RecipeDetailSkeleton } from '../components/ui/Skeleton'
import { useAuth } from '../context/useAuth'
import { useEntitlement } from '../lib/useEntitlement'
import { useFavorites } from '../context/useFavorites'
import { scaleIngredientText } from '../lib/ingredientScaling'
import { useWakeLock } from '../lib/useWakeLock'
import { signalAlarm } from '../lib/alarm'
import { getStepIngredientIndexes } from '../lib/stepIngredients'
import {
  useCookingHistory,
  getCookingEntry,
  getCookingHistory,
  formatCookedDate,
} from '../lib/cookingHistory'
import { findLinkedRecipe } from '../lib/recipeLinks'
import {
  formatTimerTime,
  getStepTimers,
  type StepTimer,
} from '../lib/stepTimers'
import {
  DAYS,
  MEALS,
  getDayLabel,
  getMealLabel,
  getSavedPlanner,
  saveRecipeToPlanner,
  type DayKey,
  type MealKey,
} from '../lib/weeklyPlanner'
import { getProfile, type UserProfile } from '../services/profiles'
import {
  deleteRecipe,
  duplicateRecipe,
  getRecipeById,
  getRecipes,
} from '../services/recipes'
import { addRecipeIngredientsToShoppingList } from '../services/shoppingList'
import { getRecipeNote, saveRecipeNote } from '../services/recipeNotes'
import AddToCollectionMenu from '../components/recipes/AddToCollectionMenu'
import RecipeNutritionCard from '../components/recipes/RecipeNutritionCard'
import type { Recipe } from '../types/recipe'
import { pickCookingCelebration } from '../lib/cookingMilestones'
import { celebrate } from '../lib/playful'

/** Horodatage de fin d'un minuteur lancé maintenant (appelé depuis un clic). */
function deadlineIn(seconds: number) {
  return Date.now() + seconds * 1000
}

export default function RecipeDetailsPage() {
  const { confirm } = useDialogs()
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { hasAccess } = useEntitlement()
  const { history: cookingHistory, recordCooked, undoCooked } =
    useCookingHistory()
  const { isFavorite: isFavoriteCtx, toggleFavorite: toggleFavoriteCtx } =
    useFavorites()

  const recipeId = Number(id)
  const invalidRecipeId = !id || Number.isNaN(recipeId)
  const viewerId = user?.id
  const isFavorite = !!viewerId && isFavoriteCtx(recipeId)

  const [recipe, setRecipe] = useState<Recipe | null>(null)
  const [authorProfile, setAuthorProfile] = useState<UserProfile | null>(null)

  const [similarRecipes, setSimilarRecipes] = useState<Recipe[]>([])
  const [allRecipes, setAllRecipes] = useState<Recipe[]>([])

  const [loading, setLoading] = useState(!invalidRecipeId)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [isDeleting, setIsDeleting] = useState(false)
  const [isDuplicating, setIsDuplicating] = useState(false)
  const [favoriteLoading, setFavoriteLoading] = useState(false)

  const [noteText, setNoteText] = useState('')
  const [noteInitial, setNoteInitial] = useState('')
  const [savingNote, setSavingNote] = useState(false)
  const [noteSaved, setNoteSaved] = useState(false)
  const [addingIngredientIndex, setAddingIngredientIndex] = useState<
    number | null
  >(null)

  const [selectedPlanningDay, setSelectedPlanningDay] =
    useState<DayKey>('monday')
  const [selectedPlanningMeal, setSelectedPlanningMeal] =
    useState<MealKey>('dinner')

  const [selectedServings, setSelectedServings] = useState(1)

  const [guidedCookingOpen, setGuidedCookingOpen] = useState(false)
  const [currentStepIndex, setCurrentStepIndex] = useState(0)

  // Maintient l'écran allumé pendant la cuisine guidée.
  const screenKeptAwake = useWakeLock(guidedCookingOpen)

  const [activeTimerSeconds, setActiveTimerSeconds] = useState<number | null>(
    null,
  )
  const [activeTimerLabel, setActiveTimerLabel] = useState('')
  const [remainingTimerSeconds, setRemainingTimerSeconds] = useState(0)
  const [timerRunning, setTimerRunning] = useState(false)
  const timerEndsAt = useRef<number | null>(null)
  const [activeTimerStep, setActiveTimerStep] = useState<number | null>(null)
  // Mise en place : ingrédients cochés « prêts » pendant le mode cuisine.
  const [preparedIngredients, setPreparedIngredients] = useState<number[]>([])
  const swipeStart = useRef<{ x: number; y: number } | null>(null)
  const stepCount = recipe?.steps.length ?? 0

  const successTimeoutRef = useRef<number | null>(null)

  const isOwner = !!viewerId && !!recipe && recipe.userId === viewerId

  function hideSuccessMessage() {
    if (successTimeoutRef.current !== null) {
      window.clearTimeout(successTimeoutRef.current)
      successTimeoutRef.current = null
    }

    setSuccessMessage('')
  }

  function showSuccessMessage(message: string, duration = 3000) {
    if (successTimeoutRef.current !== null) {
      window.clearTimeout(successTimeoutRef.current)
    }

    setSuccessMessage(message)

    successTimeoutRef.current = window.setTimeout(() => {
      setSuccessMessage('')
      successTimeoutRef.current = null
    }, duration)
  }

  function handleMarkCooked() {
    if (!recipe) return
    const before = getCookingHistory()
    recordCooked(recipe.id)
    showSuccessMessage('Bravo ! Recette marquée comme cuisinée 🎉')
    // Un palier franchi (premier plat, 10 recettes différentes…) : Chloé le fête.
    const achievement = pickCookingCelebration(before, getCookingHistory())
    if (achievement) celebrate(achievement)
  }

  function handleUndoCooked() {
    if (!recipe) return
    undoCooked(recipe.id)
    showSuccessMessage('Enregistrement annulé.')
  }

  useEffect(() => {
    return () => {
      if (successTimeoutRef.current !== null) {
        window.clearTimeout(successTimeoutRef.current)
      }
    }
  }, [])

  useEffect(() => {
  if (invalidRecipeId) return

  window.scrollTo({
    top: 0,
    left: 0,
    behavior: 'auto',
  })
}, [invalidRecipeId, recipeId])

  useEffect(() => {
    let ignore = false

    if (invalidRecipeId) return

    getRecipeById(recipeId)
      .then(async (data) => {
        if (!data) {
          throw new Error('Recette introuvable.')
        }

        const authorProfilePromise = data.userId
          ? getProfile(data.userId).catch((error) => {
              console.error(error)
              return null
            })
          : Promise.resolve(null)

        const recipesPromise = getRecipes().catch((error) => {
          console.error(error)
          return []
        })

        const [loadedAuthorProfile, allRecipes] = await Promise.all([
          authorProfilePromise,
          recipesPromise,
        ])

        const currentRecipeTags = data.tags.map((tag) => tag.toLowerCase())

        const relatedRecipes = allRecipes
          .filter((item) => item.id !== data.id)
          .filter((item) => {
            const sameCategory = item.category === data.category

            const hasCommonTag = item.tags.some((tag) =>
              currentRecipeTags.includes(tag.toLowerCase()),
            )

            return sameCategory || hasCommonTag
          })
          .sort((a, b) => {
            const aSameCategory = a.category === data.category ? 1 : 0
            const bSameCategory = b.category === data.category ? 1 : 0

            if (aSameCategory !== bSameCategory) {
              return bSameCategory - aSameCategory
            }

            const aCommonTags = a.tags.filter((tag) =>
              currentRecipeTags.includes(tag.toLowerCase()),
            ).length

            const bCommonTags = b.tags.filter((tag) =>
              currentRecipeTags.includes(tag.toLowerCase()),
            ).length

            return bCommonTags - aCommonTags
          })
          .slice(0, 3)

        if (!ignore) {
          setRecipe(data)
          setSelectedServings(Math.max(1, data.servings))
          setAuthorProfile(loadedAuthorProfile)
          setSimilarRecipes(relatedRecipes)
          setAllRecipes(allRecipes)
          setCurrentStepIndex(0)
          setGuidedCookingOpen(false)
          setActiveTimerSeconds(null)
          setActiveTimerLabel('')
          setRemainingTimerSeconds(0)
          setTimerRunning(false)
          hideSuccessMessage()
        }
      })
      .catch((error) => {
        if (!ignore) {
          console.error(error)
          setErrorMessage('Impossible de charger cette recette.')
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
  }, [invalidRecipeId, recipeId, viewerId])

  // Flèches du clavier pour changer d'étape (sauf pendant une saisie).
  useEffect(() => {
    if (!guidedCookingOpen) return

    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (event.key === 'ArrowRight') {
        setCurrentStepIndex((index) => Math.min(index + 1, Math.max(0, stepCount - 1)))
      } else if (event.key === 'ArrowLeft') {
        setCurrentStepIndex((index) => Math.max(index - 1, 0))
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [guidedCookingOpen, stepCount])

  // Le minuteur se cale sur l'heure réelle (`timerEndsAt`) : il reste juste
  // même quand le téléphone met la page en veille, et sonne à la fin.
  useEffect(() => {
    if (!guidedCookingOpen || !timerRunning) return

    const intervalId = window.setInterval(() => {
      const endsAt = timerEndsAt.current
      if (endsAt === null) return

      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
      setRemainingTimerSeconds(left)

      if (left === 0) {
        timerEndsAt.current = null
        setTimerRunning(false)
        signalAlarm()
      }
    }, 500)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [guidedCookingOpen, timerRunning])

  async function handleDelete() {
    if (!recipe) return

    const confirmDelete = await confirm({
      title: 'Supprimer la recette',
      message: `Voulez-vous vraiment supprimer la recette « ${recipe.title} » ?`,
      confirmLabel: 'Supprimer',
      tone: 'danger',
    })

    if (!confirmDelete) return

    try {
      setIsDeleting(true)
      await deleteRecipe(recipe.id)
      navigate('/recipes')
    } catch (error) {
      console.error(error)
      setErrorMessage('Impossible de supprimer cette recette.')
    } finally {
      setIsDeleting(false)
    }
  }

  async function handleToggleFavorite() {
    if (!user) {
      navigate('/auth')
      return
    }

    if (!recipe) return

    if (!hasAccess) {
      navigate('/premium')
      return
    }

    try {
      setFavoriteLoading(true)
      setErrorMessage('')
      hideSuccessMessage()

      const newValue = await toggleFavoriteCtx(recipe.id)

      showSuccessMessage(
        newValue
          ? 'Recette ajoutée aux favoris.'
          : 'Recette retirée des favoris.',
        2500,
      )
    } catch (error) {
      console.error(error)
      hideSuccessMessage()
      setErrorMessage('Impossible de modifier les favoris.')
    } finally {
      setFavoriteLoading(false)
    }
  }

  // Charge la note personnelle privée pour cette recette.
  useEffect(() => {
    let ignore = false

    if (!user || !recipe) {
      // Non dérivable : `noteText` est un champ éditable, il ne peut pas être
      // recalculé à chaque rendu sans écraser la saisie en cours. On le remet
      // à zéro quand il n'y a plus de note à afficher.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- champ éditable, remise à zéro volontaire
      setNoteText('')
      setNoteInitial('')
      return
    }

    getRecipeNote(recipe.id).then((note) => {
      if (!ignore) {
        setNoteText(note)
        setNoteInitial(note)
      }
    })

    return () => {
      ignore = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, recipe?.id])

  async function handleSaveNote() {
    if (!user) {
      navigate('/auth')
      return
    }

    if (!hasAccess) {
      navigate('/premium')
      return
    }

    if (!recipe) return

    try {
      setSavingNote(true)
      setNoteSaved(false)
      setErrorMessage('')

      await saveRecipeNote(recipe.id, noteText)

      setNoteInitial(noteText)
      setNoteSaved(true)
      window.setTimeout(() => setNoteSaved(false), 2500)
    } catch (error) {
      console.error(error)
      setErrorMessage("Impossible d'enregistrer la note.")
    } finally {
      setSavingNote(false)
    }
  }

  async function handleDuplicate() {
    if (!user) {
      navigate('/auth')
      return
    }

    if (!hasAccess) {
      navigate('/premium')
      return
    }

    if (!recipe) return

    try {
      setIsDuplicating(true)
      setErrorMessage('')

      const copy = await duplicateRecipe(recipe)

      // On ouvre la copie (brouillon) pour l'adapter puis la publier.
      navigate(`/recipes/${copy.id}/edit`)
    } catch (error) {
      console.error(error)
      setErrorMessage('Impossible de dupliquer la recette.')
      setIsDuplicating(false)
    }
  }

  async function handleAddIngredientToShoppingList(
    ingredient: string,
    index: number,
  ) {
    if (!user) {
      navigate('/auth')
      return
    }

    if (!recipe) return

    if (!hasAccess) {
      navigate('/premium')
      return
    }

    try {
      setAddingIngredientIndex(index)
      setErrorMessage('')
      hideSuccessMessage()

      const addedItems = await addRecipeIngredientsToShoppingList(recipe.id, [
        ingredient,
      ])

      if (addedItems.length === 0) {
        showSuccessMessage(`"${ingredient}" est déjà dans votre liste de courses.`)
      } else {
        showSuccessMessage(`"${ingredient}" a été ajouté à votre liste de courses.`)
      }
    } catch (error) {
      console.error(error)

      hideSuccessMessage()
      setErrorMessage(
        'Impossible d’ajouter cet ingrédient à la liste de courses.',
      )
    } finally {
      setAddingIngredientIndex(null)
    }
  }

  async function handleAddRecipeToPlanning() {
    if (!user) {
      navigate('/auth')
      return
    }

    if (!recipe) return

    if (!hasAccess) {
      navigate('/premium')
      return
    }

    const currentPlanner = getSavedPlanner()
    const currentRecipeId =
      currentPlanner[selectedPlanningDay][selectedPlanningMeal]

    const dayLabel = getDayLabel(selectedPlanningDay)
    const mealLabel = getMealLabel(selectedPlanningMeal)

    if (currentRecipeId && currentRecipeId !== String(recipe.id)) {
      const confirmReplace = await confirm({
        title: 'Remplacer la recette prévue',
        message: `Il y a déjà une recette prévue pour ${dayLabel.toLowerCase()} ${mealLabel.toLowerCase()}. La remplacer par « ${recipe.title} » ?`,
        confirmLabel: 'Remplacer',
      })

      if (!confirmReplace) {
        return
      }
    }

    try {
      setErrorMessage('')
      hideSuccessMessage()

      saveRecipeToPlanner(selectedPlanningDay, selectedPlanningMeal, recipe.id)

      const ingredientsToAdd = recipe.ingredients.map((ingredient) =>
        scaleIngredientText(ingredient, recipe.servings, selectedServings),
      )

      const addedItems = await addRecipeIngredientsToShoppingList(
        recipe.id,
        ingredientsToAdd,
      )

      if (currentRecipeId && currentRecipeId !== String(recipe.id)) {
        showSuccessMessage(
          `Recette remplacée dans le planning pour ${dayLabel.toLowerCase()} ${mealLabel.toLowerCase()}.`,
        )
      } else if (addedItems.length > 0) {
        showSuccessMessage(
          'Recette ajoutée au planning. Les ingrédients ont aussi été ajoutés à la liste de courses.',
        )
      } else {
        showSuccessMessage(
          'Recette ajoutée au planning. Les ingrédients étaient déjà dans la liste de courses.',
        )
      }
    } catch (error) {
      console.error(error)

      hideSuccessMessage()

      if (
        error instanceof Error &&
        error.message.toLowerCase().includes('déjà dans la liste')
      ) {
        showSuccessMessage(
          'Recette ajoutée au planning. Les ingrédients étaient déjà dans la liste de courses.',
        )
        return
      }

      setErrorMessage(
        'La recette a peut-être été ajoutée au planning, mais impossible d’ajouter les ingrédients à la liste de courses.',
      )
    }
  }

  function decreaseServings() {
    setSelectedServings((currentValue) => Math.max(1, currentValue - 1))
  }

  function increaseServings() {
    setSelectedServings((currentValue) => currentValue + 1)
  }

  function resetServings() {
    if (!recipe) return

    setSelectedServings(Math.max(1, recipe.servings))
  }

  function clearTimerState() {
    timerEndsAt.current = null
    setActiveTimerStep(null)
    setActiveTimerSeconds(null)
    setActiveTimerLabel('')
    setRemainingTimerSeconds(0)
    setTimerRunning(false)
  }

  function openGuidedCooking() {
    if (!recipe || recipe.steps.length === 0) return

    clearTimerState()
    setPreparedIngredients([])
    setCurrentStepIndex(0)
    setGuidedCookingOpen(true)
  }

  function closeGuidedCooking() {
    clearTimerState()
    setGuidedCookingOpen(false)
  }

  // Le minuteur continue d'une étape à l'autre (« 30 min au four » pendant
  // qu'on prépare la suite) : on ne l'efface pas en changeant d'étape.
  function goToPreviousStep() {
    setCurrentStepIndex((currentIndex) => Math.max(currentIndex - 1, 0))
  }

  function goToNextStep() {
    if (!recipe) return

    setCurrentStepIndex((currentIndex) =>
      Math.min(currentIndex + 1, recipe.steps.length - 1),
    )
  }

  function startTimer(timer: StepTimer) {
    setActiveTimerSeconds(timer.seconds)
    setActiveTimerLabel(timer.label)
    setRemainingTimerSeconds(timer.seconds)
    setActiveTimerStep(currentStepIndex)
    timerEndsAt.current = deadlineIn(timer.seconds)
    setTimerRunning(true)
  }

  function toggleTimer() {
    if (activeTimerSeconds === null) return

    if (remainingTimerSeconds === 0) {
      setRemainingTimerSeconds(activeTimerSeconds)
      timerEndsAt.current = deadlineIn(activeTimerSeconds)
      setTimerRunning(true)
      return
    }

    if (timerRunning) {
      timerEndsAt.current = null
      setTimerRunning(false)
    } else {
      timerEndsAt.current = deadlineIn(remainingTimerSeconds)
      setTimerRunning(true)
    }
  }

  function resetTimer() {
    if (activeTimerSeconds === null) return

    timerEndsAt.current = null
    setRemainingTimerSeconds(activeTimerSeconds)
    setTimerRunning(false)
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)

      setErrorMessage('')
      showSuccessMessage('Lien copié dans le presse-papiers.', 2500)
    } catch (error) {
      console.error(error)

      hideSuccessMessage()
      setErrorMessage('Impossible de copier le lien.')
    }
  }

  async function handleShare() {
    if (!recipe) return

    const url = window.location.href
    const shareData: ShareData = {
      title: recipe.title,
      text: recipe.description
        ? `${recipe.title} — ${recipe.description}`
        : `${recipe.title} — une recette à découvrir sur Carnet de recettes`,
      url,
    }

    // Partage natif (feuille de partage du système) si dispo, sinon on copie.
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share(shareData)
      } catch (error) {
        // L'utilisateur a annulé la feuille de partage : on ignore.
        if ((error as Error)?.name !== 'AbortError') {
          console.error(error)
        }
      }
      return
    }

    await handleCopyLink()
  }

  function handlePrint() {
    window.print()
  }

  if (invalidRecipeId) {
    return (
      <section className="rounded-[2rem] bg-white px-6 py-10 shadow-sm ring-1 ring-bark">
        <Alert tone="error" className="mb-6">
          Recette introuvable.
        </Alert>

        <Link
          to="/recipes"
          className="font-bold text-orange-700 hover:text-orange-800"
        >
          ← Retour aux recettes
        </Link>
      </section>
    )
  }

  if (loading) {
    return <RecipeDetailSkeleton />
  }

  if (!recipe) {
    return (
      <section className="rounded-[2rem] bg-white px-6 py-10 shadow-sm ring-1 ring-bark">
        <Alert tone="error" className="mb-6">
          {errorMessage || 'Recette introuvable.'}
        </Alert>

        <Link
          to="/recipes"
          className="font-bold text-orange-700 hover:text-orange-800"
        >
          ← Retour aux recettes
        </Link>
      </section>
    )
  }

  const totalTime = recipe.prepTime + recipe.cookTime
  const imageToDisplay = recipe.imageUrl || recipe.image

  const scaledIngredients = recipe.ingredients.map((ingredient) =>
    scaleIngredientText(ingredient, recipe.servings, selectedServings),
  )

  // Liens créés manuellement dans le formulaire, résolus en recettes.
  const manualLinkedRecipes = recipe.relatedRecipeIds
    .map((relatedId) => allRecipes.find((item) => item.id === relatedId))
    .filter((item): item is Recipe => Boolean(item))

  const authorName = authorProfile?.username || 'Utilisateur'
  const authorBio = authorProfile?.bio ?? ''
  const authorAvatarUrl = authorProfile?.avatarUrl ?? ''
  const authorLetter = authorName.charAt(0).toUpperCase() || 'U'

  const cookEntry = getCookingEntry(cookingHistory, recipe.id)

  const currentStep = recipe.steps[currentStepIndex]
  const currentStepIngredientIndexes = currentStep
    ? getStepIngredientIndexes(currentStep, recipe.ingredients)
    : []

  function togglePrepared(index: number) {
    setPreparedIngredients((current) =>
      current.includes(index) ? current.filter((item) => item !== index) : [...current, index],
    )
  }

  function handleSwipeEnd(x: number, y: number) {
    const start = swipeStart.current
    swipeStart.current = null
    if (!start) return
    const dx = x - start.x
    const dy = y - start.y
    if (Math.abs(dx) < 60 || Math.abs(dy) > 50) return
    if (dx < 0) goToNextStep()
    else goToPreviousStep()
  }
  const currentStepTimers = getStepTimers(currentStep || '')

  const guidedProgress =
    recipe.steps.length > 0
      ? Math.round(((currentStepIndex + 1) / recipe.steps.length) * 100)
      : 0

  return (
    <>
    <RecipeSeo recipe={recipe} authorName={authorProfile?.username || undefined} />
    <PrintableRecipeSheet
      recipe={recipe}
      imageToDisplay={typeof imageToDisplay === 'string' ? imageToDisplay : undefined}
      scaledIngredients={scaledIngredients}
      selectedServings={selectedServings}
      totalTime={totalTime}
    />
      {guidedCookingOpen && currentStep && (
        <div className="fixed inset-0 z-[100] overflow-y-auto bg-cream-50 px-4 py-4 print:hidden sm:px-5 sm:py-6">
          <div className="mx-auto flex min-h-full max-w-5xl flex-col">
            <div className="mb-5 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-black uppercase tracking-wide text-orange-600 sm:text-sm">
                  Mode cuisson guidée
                </p>

                <h1 className="mt-2 line-clamp-2 text-2xl font-black text-stone-950 sm:text-3xl md:text-5xl">
                  {recipe.title}
                </h1>
              </div>

              <button
                type="button"
                onClick={closeGuidedCooking}
                className="w-full rounded-full bg-card ring-1 ring-bark px-5 py-3 font-black text-orange-700 shadow-sm transition hover:bg-orange-50 sm:w-auto"
              >
                Quitter
              </button>
            </div>

            <div className="mb-5 rounded-full bg-white p-2 shadow-sm ring-1 ring-bark sm:mb-8">
              <div
                className="h-3 rounded-full bg-orange-500 transition-all sm:h-4"
                style={{ width: `${guidedProgress}%` }}
              />
            </div>

            <div className="grid grid-cols-1 flex-1 gap-5 lg:grid-cols-[0.8fr_1.2fr] lg:gap-8">
              <aside className="rounded-[1.75rem] bg-white p-5 shadow-sm ring-1 ring-bark sm:rounded-[2rem] sm:p-6">
                <p className="font-black text-orange-600">Ingrédients</p>

                <p className="mt-1 text-sm font-semibold text-stone-500">
                  Quantités pour {selectedServings} personne
                  {selectedServings > 1 ? 's' : ''} · touchez un ingrédient
                  quand il est prêt
                </p>

                <ul className="mt-5 max-h-[320px] space-y-3 overflow-y-auto pr-1 lg:max-h-none lg:overflow-visible">
                  {scaledIngredients.map((ingredient, index) => {
                    const isPrepared = preparedIngredients.includes(index)
                    const isInStep = currentStepIngredientIndexes.includes(index)
                    return (
                      <li key={`${ingredient}-${index}`}>
                        <button
                          type="button"
                          onClick={() => togglePrepared(index)}
                          aria-pressed={isPrepared}
                          className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-semibold transition sm:text-base ${
                            isInStep
                              ? 'bg-orange-50 text-stone-900 ring-2 ring-orange-400'
                              : 'bg-cream-50 text-stone-700'
                          } ${isPrepared ? 'opacity-50' : ''}`}
                        >
                          <span
                            aria-hidden="true"
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-xs font-black ${
                              isPrepared ? 'bg-green-600 text-white' : 'ring-1 ring-stone-300'
                            }`}
                          >
                            {isPrepared ? '✓' : ''}
                          </span>
                          <span className={`min-w-0 flex-1 ${isPrepared ? 'line-through' : ''}`}>
                            {ingredient}
                          </span>
                          {isInStep && (
                            <span className="shrink-0 rounded-full bg-orange-500 px-2 py-0.5 text-xs font-black text-espresso">
                              Étape
                            </span>
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </aside>

              <main
                className="flex flex-col justify-between rounded-[2rem] bg-white p-5 shadow-sm ring-1 ring-bark sm:p-8 md:rounded-[2.5rem] md:p-10"
                onTouchStart={(event) => {
                  const touch = event.touches[0]
                  swipeStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null
                }}
                onTouchEnd={(event) => {
                  const touch = event.changedTouches[0]
                  if (touch) handleSwipeEnd(touch.clientX, touch.clientY)
                }}
              >
                <div>
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
                    <span className="rounded-full bg-orange-100 px-4 py-2 text-sm font-black text-orange-700 sm:px-5">
                      Étape {currentStepIndex + 1} sur {recipe.steps.length}
                    </span>

                    <div className="flex items-center gap-2">
                      {screenKeptAwake && (
                        <span
                          title="L’écran reste allumé pendant la cuisine"
                          className="rounded-full bg-green-50 px-4 py-2 text-sm font-black text-green-700 ring-1 ring-green-100 sm:px-5"
                        >
                          🔆 Écran allumé
                        </span>
                      )}

                      <span className="rounded-full bg-cream-50 px-4 py-2 text-sm font-black text-stone-700 ring-1 ring-bark sm:px-5">
                        {guidedProgress}&nbsp;%
                      </span>
                    </div>
                  </div>

                  {currentStepIngredientIndexes.length > 0 && (
                    <div className="mb-4 flex flex-wrap items-center gap-2">
                      <span className="text-sm font-black text-orange-600">
                        Pour cette étape :
                      </span>
                      {currentStepIngredientIndexes.map((index) => (
                        <span
                          key={index}
                          className="rounded-full bg-orange-50 px-3 py-1 text-sm font-bold text-stone-800 ring-1 ring-orange-200"
                        >
                          {scaledIngredients[index]}
                        </span>
                      ))}
                    </div>
                  )}

                  <p className="text-2xl font-black leading-relaxed text-stone-950 sm:text-3xl md:text-5xl md:leading-relaxed">
                    {currentStep}
                  </p>

                  <p className="mt-3 text-xs font-semibold text-stone-400 sm:hidden">
                    Glissez vers la gauche ou la droite pour changer d’étape.
                  </p>

                  {currentStepTimers.length > 0 && (
                    <div className="mt-6 rounded-[1.75rem] bg-cream-50 p-5 ring-1 ring-bark sm:mt-8 sm:rounded-[2rem]">
                      <p className="font-black text-orange-600">
                        Minuteur détecté
                      </p>

                      <div className="mt-4 grid grid-cols-1 gap-3 sm:flex sm:flex-wrap">
                        {currentStepTimers.map((timer) => (
                          <button
                            key={`${timer.label}-${timer.seconds}`}
                            type="button"
                            onClick={() => startTimer(timer)}
                            className="rounded-full bg-orange-500 px-5 py-3 font-black text-espresso shadow-sm transition hover:bg-orange-400"
                          >
                            Lancer {timer.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeTimerSeconds !== null && (
                    <div className="mt-6 rounded-[1.75rem] bg-stone-950 p-5 text-white shadow-sm sm:mt-8 sm:rounded-[2rem] sm:p-6">
                      <p className="text-sm font-black uppercase tracking-wide text-orange-300">
                        Minuteur {activeTimerLabel}
                        {activeTimerStep !== null && activeTimerStep !== currentStepIndex
                          ? ` · étape ${activeTimerStep + 1}`
                          : ''}
                      </p>

                      <p className="mt-3 text-4xl font-black sm:text-5xl">
                        {formatTimerTime(remainingTimerSeconds)}
                      </p>

                      {remainingTimerSeconds === 0 && (
                        <p className="mt-3 font-bold text-green-300">
                          Minuteur terminé !
                        </p>
                      )}

                      <div className="mt-5 grid grid-cols-1 gap-3 sm:flex sm:flex-wrap">
                        <button
                          type="button"
                          onClick={toggleTimer}
                          className="rounded-full bg-white px-5 py-3 font-black text-stone-950 transition hover:bg-orange-50"
                        >
                          {timerRunning
                            ? 'Pause'
                            : remainingTimerSeconds === 0
                              ? 'Relancer'
                              : 'Reprendre'}
                        </button>

                        <button
                          type="button"
                          onClick={resetTimer}
                          className="rounded-full border border-white/20 px-5 py-3 font-black text-white transition hover:bg-white/10"
                        >
                          Réinitialiser
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-8 grid grid-cols-1 gap-3 sm:mt-10 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={goToPreviousStep}
                    disabled={currentStepIndex === 0}
                    className="rounded-full bg-card ring-1 ring-bark px-6 py-4 font-black text-orange-700 transition hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    ← Précédent
                  </button>

                  {currentStepIndex === recipe.steps.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => {
                        handleMarkCooked()
                        closeGuidedCooking()
                      }}
                      className="rounded-full bg-green-600 px-6 py-4 font-black text-white shadow-sm transition hover:bg-green-700"
                    >
                      Terminer la recette
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={goToNextStep}
                      className="rounded-full bg-orange-500 px-6 py-4 font-black text-espresso shadow-sm transition hover:bg-orange-400"
                    >
                      Suivant →
                    </button>
                  )}
                </div>
              </main>
            </div>
          </div>
        </div>
      )}

      <section className="space-y-8 sm:space-y-10 print:hidden">
        <div className="print:hidden">
          <Link
            to="/recipes"
            className="inline-flex w-full items-center justify-center rounded-full bg-white px-5 py-3 font-bold text-orange-700 shadow-sm ring-1 ring-bark transition hover:bg-orange-50 sm:w-auto"
          >
            ← Retour aux recettes
          </Link>
        </div>

        {successMessage && (
          <div className="fixed bottom-24 left-4 right-4 z-[90] rounded-2xl bg-espresso px-5 py-4 text-sm font-bold text-white shadow-lift print:hidden sm:bottom-6 sm:left-auto sm:right-6 sm:max-w-sm">
            ✅ {successMessage}
          </div>
        )}

        {errorMessage && (
          <Alert tone="error" className="print:hidden">
            {errorMessage}
          </Alert>
        )}

        <div className="space-y-8">
          <div className="min-w-0 space-y-8">
          <article className="overflow-hidden rounded-[2rem] bg-cream-50 shadow-card ring-1 ring-bark sm:rounded-[2.5rem]">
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
              </div>

              <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-terracotta-deep sm:text-sm">
                Recette maison
              </p>

              <h1 className="text-3xl font-black tracking-tight text-stone-950 sm:text-4xl md:text-5xl">
                {recipe.title}
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-7 text-stone-600 sm:mt-5 sm:text-lg sm:leading-8">
                {recipe.description}
              </p>

              {recipe.userId && (
                <Link
                  to={`/users/${recipe.userId}`}
                  className="mt-6 block rounded-[1.75rem] bg-white p-4 shadow-sm ring-1 ring-bark transition hover:bg-orange-50 print:hidden sm:mt-7 sm:rounded-[2rem] sm:p-5"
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
                <div className="rounded-[1.35rem] bg-white px-4 py-4 shadow-sm ring-1 ring-bark sm:rounded-[1.5rem]">
                  <p className="text-xs font-medium text-stone-500 sm:text-sm">
                    Préparation
                  </p>

                  <p className="mt-1 text-lg font-black text-stone-950 sm:text-xl">
                    {recipe.prepTime} min
                  </p>
                </div>

                <div className="rounded-[1.35rem] bg-white px-4 py-4 shadow-sm ring-1 ring-bark sm:rounded-[1.5rem]">
                  <p className="text-xs font-medium text-stone-500 sm:text-sm">
                    Cuisson
                  </p>

                  <p className="mt-1 text-lg font-black text-stone-950 sm:text-xl">
                    {recipe.cookTime} min
                  </p>
                </div>

                <div className="rounded-[1.35rem] bg-white px-4 py-4 shadow-sm ring-1 ring-bark sm:rounded-[1.5rem]">
                  <p className="text-xs font-medium text-stone-500 sm:text-sm">
                    Total
                  </p>

                  <p className="mt-1 text-lg font-black text-stone-950 sm:text-xl">
                    {totalTime} min
                  </p>
                </div>

                <div className="rounded-[1.35rem] bg-white px-4 py-4 shadow-sm ring-1 ring-bark sm:rounded-[1.5rem]">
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

        <div className="rounded-[1.75rem] bg-white p-4 shadow-sm ring-1 ring-bark print:hidden sm:rounded-[2rem] sm:p-5">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <p className="text-xs font-black uppercase tracking-wide text-orange-600 sm:text-sm">
                    Actions rapides
                  </p>

                  {isOwner && (
                    <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">
                      Votre recette
                    </span>
                  )}
                </div>

                <div className="space-y-4">
                  <Button
                    type="button"
                    onClick={openGuidedCooking}
                    disabled={recipe.steps.length === 0}
                    fullWidth
                    size="lg"
                  >
                    <span>▶</span>
                    <span>Lancer la recette</span>
                  </Button>

                  <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
                    <button
                      type="button"
                      data-burst="🎉,👩‍🍳,✨,🍽️"
                      data-burst-count="14"
                      onClick={handleMarkCooked}
                      className="group flex flex-col items-center justify-center gap-2 rounded-2xl bg-cream-50 px-2 py-4 text-center ring-1 ring-bark transition hover:-translate-y-0.5 hover:bg-white hover:ring-terracotta/40"
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sage-soft text-xl transition group-hover:scale-110">
                        ✅
                      </span>
                      <span className="text-xs font-bold leading-tight text-cacao">
                        {cookEntry ? `Cuisiné ×${cookEntry.count}` : 'J’ai cuisiné'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleFavorite}
                      disabled={favoriteLoading}
                      className="group flex flex-col items-center justify-center gap-2 rounded-2xl bg-cream-50 px-2 py-4 text-center ring-1 ring-bark transition hover:-translate-y-0.5 hover:bg-white hover:ring-terracotta/40 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span
                        className={`flex h-11 w-11 items-center justify-center rounded-full text-xl transition group-hover:scale-110 ${
                          isFavorite
                            ? 'bg-terracotta text-espresso'
                            : 'bg-terracotta-soft text-terracotta-deep'
                        }`}
                      >
                        {isFavorite ? '♥' : '♡'}
                      </span>
                      <span className="text-xs font-bold leading-tight text-cacao">
                        Favoris
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleShare}
                      className="group flex flex-col items-center justify-center gap-2 rounded-2xl bg-cream-50 px-2 py-4 text-center ring-1 ring-bark transition hover:-translate-y-0.5 hover:bg-white hover:ring-terracotta/40"
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-honey-soft text-xl transition group-hover:scale-110">
                        📤
                      </span>
                      <span className="text-xs font-bold leading-tight text-cacao">
                        Partager
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="group flex flex-col items-center justify-center gap-2 rounded-2xl bg-cream-50 px-2 py-4 text-center ring-1 ring-bark transition hover:-translate-y-0.5 hover:bg-white hover:ring-terracotta/40"
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-honey-soft text-xl transition group-hover:scale-110">
                        🔗
                      </span>
                      <span className="text-xs font-bold leading-tight text-cacao">
                        Copier
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handlePrint}
                      className="group flex flex-col items-center justify-center gap-2 rounded-2xl bg-cream-50 px-2 py-4 text-center ring-1 ring-bark transition hover:-translate-y-0.5 hover:bg-white hover:ring-terracotta/40"
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sage-soft text-xl transition group-hover:scale-110">
                        🖨️
                      </span>
                      <span className="text-xs font-bold leading-tight text-cacao">
                        Imprimer
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDuplicate}
                      disabled={isDuplicating}
                      className="group flex flex-col items-center justify-center gap-2 rounded-2xl bg-cream-50 px-2 py-4 text-center ring-1 ring-bark transition hover:-translate-y-0.5 hover:bg-white hover:ring-terracotta/40 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-terracotta-soft text-xl transition group-hover:scale-110">
                        📄
                      </span>
                      <span className="text-xs font-bold leading-tight text-cacao">
                        {isDuplicating ? '…' : 'Dupliquer'}
                      </span>
                    </button>

                    <AddToCollectionMenu recipeId={recipe.id} />

                    {isOwner && (
                      <>
                        <Link
                          to={`/recipes/${recipe.id}/edit`}
                          className="group flex flex-col items-center justify-center gap-2 rounded-2xl bg-cream-50 px-2 py-4 text-center ring-1 ring-bark transition hover:-translate-y-0.5 hover:bg-white hover:ring-terracotta/40"
                        >
                          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-honey-soft text-xl transition group-hover:scale-110">
                            ✏️
                          </span>
                          <span className="text-xs font-bold leading-tight text-cacao">
                            Modifier
                          </span>
                        </Link>

                        <button
                          type="button"
                          onClick={handleDelete}
                          disabled={isDeleting}
                          className="group flex flex-col items-center justify-center gap-2 rounded-2xl bg-cream-50 px-2 py-4 text-center ring-1 ring-bark transition hover:-translate-y-0.5 hover:bg-white hover:ring-danger disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-danger-soft text-xl transition group-hover:scale-110">
                            🗑️
                          </span>
                          <span className="text-xs font-bold leading-tight text-danger-deep">
                            {isDeleting ? '…' : 'Supprimer'}
                          </span>
                        </button>
                      </>
                    )}
                  </div>

                  {cookEntry && (
                    <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-sage-deep">
                      <span>
                        🍳 Déjà cuisiné {cookEntry.count} fois · dernière fois le{' '}
                        {formatCookedDate(cookEntry.lastCookedAt)}
                      </span>
                      <button
                        type="button"
                        onClick={handleUndoCooked}
                        className="text-xs font-bold text-hazel underline underline-offset-2 transition hover:text-cacao"
                      >
                        annuler
                      </button>
                    </p>
                  )}
                </div>
              </div>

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
        </div>

        </div>
          <div>
              <RecipeNutritionCard recipe={recipe} />

              {user && (
                <div className="mt-7 rounded-[1.75rem] bg-white p-5 shadow-sm ring-1 ring-bark print:hidden sm:mt-8 sm:rounded-[2rem] sm:p-6">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-honey-soft text-2xl">
                      📝
                    </span>

                    <div>
                      <h3 className="text-lg font-black text-stone-950">
                        Mes notes
                      </h3>
                      <p className="text-sm text-stone-500">
                        Privé — visible de vous seul.
                      </p>
                    </div>
                  </div>

                  <textarea
                    value={noteText}
                    onChange={(event) => {
                      setNoteText(event.target.value)
                      setNoteSaved(false)
                    }}
                    rows={4}
                    placeholder="Vos ajustements : « la prochaine fois, moins de sucre »…"
                    className="mt-4 w-full rounded-2xl bg-linen ring-1 ring-bark px-4 py-3 text-cacao outline-none transition focus:bg-card focus:ring-2 focus:ring-bark focus:shadow-md"
                  />

                  {noteSaved && (
                    <p className="mt-2 text-sm font-semibold text-sage-deep">
                      Note enregistrée ✓
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={handleSaveNote}
                    disabled={savingNote || noteText === noteInitial}
                    className="mt-3 w-full rounded-full bg-terracotta px-6 py-3 font-bold text-espresso shadow-soft transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {savingNote ? 'Enregistrement...' : 'Enregistrer ma note'}
                  </button>
                </div>
              )}

              <div className="mt-7 rounded-[1.75rem] bg-white p-5 shadow-sm ring-1 ring-bark print:hidden sm:mt-8 sm:rounded-[2rem] sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs font-black uppercase tracking-wide text-orange-600 sm:text-sm">
                      Planning de semaine
                    </p>

                    <h2 className="mt-2 text-xl font-black text-stone-950 sm:text-2xl">
                      Ajouter cette recette au planning
                    </h2>

                    <p className="mt-2 text-sm leading-6 text-stone-600 sm:text-base">
                      Choisissez un jour et un repas pour retrouver cette recette
                      dans votre planning.
                    </p>
                  </div>

                  <Link
                    to="/planning"
                    className="w-full rounded-full ring-1 ring-bark bg-cream-50 px-5 py-3 text-center text-sm font-bold text-orange-700 transition hover:bg-orange-50 sm:w-auto"
                  >
                    Voir le planning
                  </Link>
                </div>

                <div className="mt-5 space-y-4">
  <div>
    <p className="mb-2 text-sm font-black uppercase tracking-wide text-stone-500">
      Jour
    </p>

    <Select
      value={selectedPlanningDay}
      onChange={(event) =>
        setSelectedPlanningDay(event.target.value as DayKey)
      }
      aria-label="Jour du planning"
    >
      {DAYS.map((day) => (
        <option key={day.key} value={day.key}>
          {day.label}
        </option>
      ))}
    </Select>
  </div>

  <div>
    <p className="mb-2 text-sm font-black uppercase tracking-wide text-stone-500">
      Repas
    </p>

    <div className="grid grid-cols-2 gap-3">
      {MEALS.map((meal) => {
        const isSelected = selectedPlanningMeal === meal.key

        return (
          <button
            key={meal.key}
            type="button"
            onClick={() => setSelectedPlanningMeal(meal.key)}
            className={`rounded-2xl px-4 py-4 text-left font-black transition ${
              isSelected
                ? 'bg-orange-500 text-espresso shadow-sm'
                : 'bg-cream-50 text-stone-800 ring-1 ring-bark hover:bg-orange-50'
            }`}
          >
            <span className="block text-2xl">{meal.emoji}</span>
            <span className="mt-2 block">{meal.label}</span>
          </button>
        )
      })}
    </div>
  </div>

  <Button
    type="button"
    size="lg"
    fullWidth
    onClick={handleAddRecipeToPlanning}
  >
    Ajouter au planning
  </Button>
</div>
              </div>

          </div>
        </div>

        <RecipeReviews recipeId={recipe.id} />

        {manualLinkedRecipes.length > 0 && (
          <section className="print:hidden">
            <div className="mb-6">
              <p className="font-bold text-orange-600">Recettes liées</p>

              <h2 className="text-2xl font-black text-stone-950 sm:text-3xl">
                À préparer avec cette recette
              </h2>

              <p className="mt-2 text-sm leading-6 text-stone-600 sm:text-base">
                Les recettes-composants reliées à cette fiche.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
              {manualLinkedRecipes.map((linkedRecipe) => (
                <RecipeCard key={linkedRecipe.id} recipe={linkedRecipe} />
              ))}
            </div>
          </section>
        )}

        {similarRecipes.length > 0 && (
          <section className="print:hidden">
            <div className="mb-6">
              <p className="font-bold text-orange-600">Suggestions</p>

              <h2 className="text-2xl font-black text-stone-950 sm:text-3xl">
                Recettes similaires
              </h2>

              <p className="mt-2 text-sm leading-6 text-stone-600 sm:text-base">
                Des idées proches par catégorie ou par tags.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
              {similarRecipes.map((similarRecipe) => (
                <RecipeCard key={similarRecipe.id} recipe={similarRecipe} />
              ))}
            </div>
          </section>
        )}
      </section>
    </>
  )
}