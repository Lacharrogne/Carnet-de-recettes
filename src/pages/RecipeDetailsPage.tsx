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
} from '../lib/cookingHistory'
import {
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
import RecipeNutritionCard from '../components/recipes/RecipeNutritionCard'
import type { Recipe } from '../types/recipe'
import { GuidedCookingMode } from '../components/recipes/GuidedCookingMode'
import { pickCookingCelebration } from '../lib/cookingMilestones'
import { celebrate } from '../lib/playful'
import { RecipeIngredientsAndSteps } from '../components/recipes/RecipeIngredientsAndSteps'
import { RecipeQuickActions } from '../components/recipes/RecipeQuickActions'
import { RecipeHero } from '../components/recipes/RecipeHero'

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
          // Recette supprimée, privée ou lien erroné : ce n'est pas une panne.
          if (!ignore) {
            setRecipe(null)
            setErrorMessage('Cette recette n’existe pas ou n’est plus disponible.')
          }
          return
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
        <GuidedCookingMode
          recipe={recipe}
          closeGuidedCooking={closeGuidedCooking}
          guidedProgress={guidedProgress}
          selectedServings={selectedServings}
          scaledIngredients={scaledIngredients}
          preparedIngredients={preparedIngredients}
          currentStepIngredientIndexes={currentStepIngredientIndexes}
          togglePrepared={togglePrepared}
          swipeStartRef={swipeStart}
          handleSwipeEnd={handleSwipeEnd}
          currentStepIndex={currentStepIndex}
          screenKeptAwake={screenKeptAwake}
          currentStep={currentStep}
          currentStepTimers={currentStepTimers}
          startTimer={startTimer}
          activeTimerSeconds={activeTimerSeconds}
          activeTimerLabel={activeTimerLabel}
          activeTimerStep={activeTimerStep}
          remainingTimerSeconds={remainingTimerSeconds}
          toggleTimer={toggleTimer}
          timerRunning={timerRunning}
          resetTimer={resetTimer}
          goToPreviousStep={goToPreviousStep}
          handleMarkCooked={handleMarkCooked}
          goToNextStep={goToNextStep}
        />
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
          <RecipeHero
            imageToDisplay={imageToDisplay}
            recipe={recipe}
            authorAvatarUrl={authorAvatarUrl}
            authorName={authorName}
            authorLetter={authorLetter}
            authorBio={authorBio}
            totalTime={totalTime}
            selectedServings={selectedServings}
          />

        <RecipeQuickActions
          isOwner={isOwner}
          openGuidedCooking={openGuidedCooking}
          recipe={recipe}
          handleMarkCooked={handleMarkCooked}
          cookEntry={cookEntry}
          handleToggleFavorite={handleToggleFavorite}
          favoriteLoading={favoriteLoading}
          isFavorite={isFavorite}
          handleShare={handleShare}
          handleCopyLink={handleCopyLink}
          handlePrint={handlePrint}
          handleDuplicate={handleDuplicate}
          isDuplicating={isDuplicating}
          handleDelete={handleDelete}
          isDeleting={isDeleting}
          handleUndoCooked={handleUndoCooked}
        />

        <RecipeIngredientsAndSteps
          recipe={recipe}
          decreaseServings={decreaseServings}
          selectedServings={selectedServings}
          increaseServings={increaseServings}
          resetServings={resetServings}
          setSelectedServings={setSelectedServings}
          scaledIngredients={scaledIngredients}
          allRecipes={allRecipes}
          handleAddIngredientToShoppingList={handleAddIngredientToShoppingList}
          addingIngredientIndex={addingIngredientIndex}
          openGuidedCooking={openGuidedCooking}
        />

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