import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { askAccount } from '../lib/accountReasons'

import PrintableRecipeSheet from '../components/recipes/PrintableRecipeSheet'
import RecipeCard from '../components/recipes/RecipeCard'
import RecipeReviews from '../components/reviews/RecipeReviews'
import { useTitleName } from '../lib/pageTitle'
import { useToday } from '../lib/useToday'
import RecipeSeo from '../components/recipes/RecipeSeo'
import Alert from '../components/ui/Alert'
import Button from '../components/ui/Button'
import { publicBio, publicName } from '../lib/discover'
import { isRowId } from '../lib/linkIds'
import { saveAdvice } from '../lib/saveAdvice'
import { useDialogs } from '../context/dialogContext'
import Select from '../components/ui/Select'
import { RecipeDetailSkeleton } from '../components/ui/Skeleton'
import { useAuth } from '../context/useAuth'
import { useEntitlement } from '../lib/useEntitlement'
import { useFavorites } from '../context/useFavorites'
import { findSimilarRecipes } from '../lib/recommendations'
import { displayUnits } from '../lib/displayUnits'
import { publishWarnings } from '../lib/publishChecks'
import { scaleIngredientText } from '../lib/ingredientScaling'
import { useWakeLock } from '../lib/useWakeLock'
import { fitSession, forgetCookingSession, loadCookingSession, saveCookingSession } from '../lib/cookingSession'
import { useCookingTimers } from '../lib/useCookingTimers'
import { getStepIngredientIndexes } from '../lib/stepIngredients'
import {
  useCookingHistory,
  getCookingEntry,
  getCookingHistory,
} from '../lib/cookingHistory'
import { formatTimerTime, getStepTimers } from '../lib/stepTimers'
import {
  DAYS,
  MEALS,
  getDayLabel,
  getMealLabel,
  getSavedPlanner,
  isRecipeInPlanner,
  persistPlanner,
  saveRecipeToPlanner,
  type DayKey,
  type MealKey,
} from '../lib/weeklyPlanner'
import { deletionMessage, forgetRecipe } from '../lib/recipeDeletion'
import { refreshShopping, shoppingList } from '../lib/shoppingSync'
import { useToast } from '../context/useToast'
import { servingsForPlan } from '../lib/recipeShopping'
import { getTableSize, peopleOf, plannedServings } from '../lib/tableSize'
import { getProfile, type UserProfile } from '../services/profiles'
import {
  deleteRecipe,
  duplicateRecipe,
  getRecipeById,
  getRecipesWithMine,
  setRecipeStatus,
} from '../services/recipes'
import {
  addRecipeIngredientsToShoppingList,
  deleteRecipeIngredientsFromShoppingList,
  prepareRecipeRemoval,
  syncPlannedRecipes,
} from '../services/shoppingList'
import { getRecipeNote, saveRecipeNote } from '../services/recipeNotes'
import RecipeNutritionCard from '../components/recipes/RecipeNutritionCard'
import type { Recipe, RecipeStatus } from '../types/recipe'
import { GuidedCookingMode } from '../components/recipes/GuidedCookingMode'
import { pickCookingCelebration } from '../lib/cookingMilestones'
import { celebrate } from '../lib/playful'
import { RecipeIngredientsAndSteps } from '../components/recipes/RecipeIngredientsAndSteps'
import { RecipeQuickActions } from '../components/recipes/RecipeQuickActions'
import { RecipeHero } from '../components/recipes/RecipeHero'

export default function RecipeDetailsPage() {
  const { choose, confirm } = useDialogs()
  const { showToast } = useToast()
  const { id } = useParams()
  const navigate = useNavigate()
  const { pathname, search, state: linkState } = useLocation()
  // On vient d'enregistrer la recette : on montre la fiche, même si on la cuisinait.
  const isJustEdited = Boolean((linkState as { isJustEdited?: boolean } | null)?.isJustEdited)
  const { user } = useAuth()
  const { hasAccess } = useEntitlement()
  const { history: cookingHistory, recordCooked, undoCooked } =
    useCookingHistory()
  const { isFavorite: isFavoriteCtx, toggleFavorite: toggleFavoriteCtx } =
    useFavorites()

  const recipeId = Number(id)
  const invalidRecipeId = !isRowId(recipeId)
  const viewerId = user?.id
  const isFavorite = !!viewerId && isFavoriteCtx(recipeId)

  const [recipe, setRecipe] = useState<Recipe | null>(null)
  const [authorProfile, setAuthorProfile] = useState<UserProfile | null>(null)

  const [similarRecipes, setSimilarRecipes] = useState<Recipe[]>([])
  const [allRecipes, setAllRecipes] = useState<Recipe[]>([])

  const [loading, setLoading] = useState(!invalidRecipeId)
  const [errorMessage, setErrorMessage] = useState('')
  // Seulement celle de l'adresse : en passant à une autre recette, l'ancienne reste un instant.
  useTitleName(recipe?.id === recipeId ? recipe?.title : null)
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

  // Sans choix de la personne, le jour proposé est aujourd'hui.
  const today = useToday()
  const [chosenPlanningDay, setChosenPlanningDay] = useState<DayKey | null>(null)
  const selectedPlanningDay = chosenPlanningDay ?? today
  const [selectedPlanningMeal, setSelectedPlanningMeal] =
    useState<MealKey>('dinner')

  const [selectedServings, setSelectedServings] = useState(1)
  /** Nombre réglé à la main sur la fiche : il vaut pour le repas ajouté au planning. */
  const servingsTouched = useRef(false)

  const [guidedCookingOpen, setGuidedCookingOpen] = useState(false)
  /** Recette modifiée en pleine cuisson : l'étape et les ingrédients prêts attendent sur la fiche. */
  const [isCookingPaused, setIsCookingPaused] = useState(false)
  const [currentStepIndex, setCurrentStepIndex] = useState(0)

  // Maintient l'écran allumé pendant la cuisine guidée.
  const screenKeptAwake = useWakeLock(guidedCookingOpen)

  const timers = useCookingTimers()
  const restoreTimers = timers.restore
  // Plat marqué comme cuisiné : plus rien à reprendre.
  const [isCooked, setIsCooked] = useState(false)
  // Mise en place : ingrédients cochés « prêts » pendant le mode cuisine.
  const [preparedIngredients, setPreparedIngredients] = useState<number[]>([])
  /** Recette perdue en pleine cuisson : le message reste le même si la page la relit. */
  const lostWhileCooking = useRef<number | null>(null)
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
    setIsCooked(true)
    // Plat fini : un minuteur oublié ne doit pas faire revenir le bandeau.
    timers.restore([])
    showSuccessMessage('Bravo ! Recette marquée comme cuisinée 🎉')
    // Un palier franchi (premier plat, 10 recettes différentes…) : Chloé le fête.
    const achievement = pickCookingCelebration(before, getCookingHistory())
    if (achievement) celebrate(achievement)
  }

  function handleUndoCooked() {
    if (!recipe) return
    undoCooked(recipe.id)
    setIsCooked(false)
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
            if (forgetCookingSession(recipeId)) lostWhileCooking.current = recipeId
            setErrorMessage(
              lostWhileCooking.current === recipeId
                ? 'Cette recette n’est plus disponible.'
                : 'Cette recette n’existe pas ou n’est plus disponible.',
            )
          }
          return
        }

        const authorProfilePromise = data.userId
          ? getProfile(data.userId).catch((error) => {
              console.error(error)
              return null
            })
          : Promise.resolve(null)

        const recipesPromise = getRecipesWithMine().catch((error) => {
          console.error(error)
          return []
        })

        const [loadedAuthorProfile, allRecipes] = await Promise.all([
          authorProfilePromise,
          recipesPromise,
        ])

        if (!ignore) {
          setRecipe(data)
          // Recette laissée en cours (page rechargée, autre page ouverte) : on y revient.
          const saved = loadCookingSession()
          const cooking = saved?.recipeId === String(data.id) ? fitSession(saved, data.steps.length) : null
          // Prévue au planning : on la montre pour le nombre de personnes prévu.
          // Prévue pour des nombres différents : celui à table.
          const [people, ...others] = new Set(peopleOf(getSavedPlanner(), data))
          const planned =
            others.length > 0 ? servingsForPlan(data, getTableSize()) : (people ?? servingsForPlan(data, null))
          setSelectedServings(cooking?.servings ?? planned)
          servingsTouched.current = false
          setAuthorProfile(loadedAuthorProfile)
          setSimilarRecipes(findSimilarRecipes(data, allRecipes))
          setAllRecipes(allRecipes)
          setCurrentStepIndex(cooking?.stepIndex ?? 0)
          setPreparedIngredients((cooking?.prepared ?? []).filter((index) => index < data.ingredients.length))
          setGuidedCookingOpen(Boolean(cooking?.isOpen) && !isJustEdited)
          setIsCookingPaused(Boolean(cooking?.isOpen) && isJustEdited)
          setIsCooked(false)
          restoreTimers(cooking?.timers ?? [])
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
  }, [invalidRecipeId, recipeId, viewerId, restoreTimers, isJustEdited])

  // Garde la recette en cours sur l'appareil. Un minuteur en marche est décrit par
  // son heure de fin : le temps restant ne compte pas, sinon on écrirait chaque seconde.
  const cookingSnapshot =
    recipe && (((guidedCookingOpen || isCookingPaused) && !isCooked) || timers.timers.length > 0)
      ? JSON.stringify({
          recipeId: String(recipe.id),
          title: recipe.title,
          stepIndex: currentStepIndex,
          stepCount: recipe.steps.length,
          servings: selectedServings,
          prepared: preparedIngredients,
          timers: timers.timers.map((timer) =>
            timer.endsAt === null ? timer : { ...timer, remaining: timer.duration },
          ),
          isOpen: guidedCookingOpen || isCookingPaused,
        })
      : null
  const loadedRecipeId = recipe ? String(recipe.id) : null

  useEffect(() => {
    if (loadedRecipeId === null) return
    if (cookingSnapshot) {
      saveCookingSession({ ...JSON.parse(cookingSnapshot), savedAt: Date.now() })
    } else if (loadCookingSession()?.recipeId === loadedRecipeId) {
      saveCookingSession(null)
    }
  }, [cookingSnapshot, loadedRecipeId])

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

  async function handleDelete() {
    if (!recipe) return

    const confirmDelete = await confirm({
      title: 'Supprimer la recette',
      message: deletionMessage(
        recipe,
        getSavedPlanner(),
        shoppingList.get().filter((item) => item.recipeId === recipe.id),
      ),
      confirmLabel: 'Supprimer',
      tone: 'danger',
    })

    if (!confirmDelete) return

    try {
      setIsDeleting(true)
      // Ce qui vient d'être coché sur ce téléphone doit d'abord partir.
      await refreshShopping()
      const removeLines = await prepareRecipeRemoval(recipe.id)
      await deleteRecipe(recipe.id)
      // Ni bandeau ni minuteur pour une recette qui n'existe plus.
      setGuidedCookingOpen(false)
      setIsCookingPaused(false)
      timers.restore([])
      forgetCookingSession(recipe.id)
      persistPlanner(forgetRecipe(getSavedPlanner(), recipe.id))
      try {
        await removeLines().catch(removeLines)
        void refreshShopping()
      } catch (error) {
        console.error(error)
        showToast({
          message: 'La recette est supprimée, mais ses ingrédients sont restés dans la liste de courses.',
          tone: 'error',
        })
      }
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
      navigate(askAccount('/favorites', pathname + search))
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
      navigate(askAccount('/note', pathname + search))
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
      navigate(askAccount('/copie', pathname + search))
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

      // On ouvre la copie, privée, pour l'adapter.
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
      navigate(askAccount('/shopping-list', pathname + search))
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
        showSuccessMessage(`"${displayUnits(ingredient)}" est déjà dans votre liste de courses.`)
      } else {
        showSuccessMessage(`"${displayUnits(ingredient)}" a été ajouté à votre liste de courses.`)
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
      navigate(askAccount('/planning', pathname + search))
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

      // Le nombre affiché vaut pour ce repas. Fiche ouverte sans y toucher : « À table ».
      const usual = servingsForPlan(recipe, getTableSize())
      const isChosen = servingsTouched.current || selectedServings !== recipe.servings
      const forThisMeal = isChosen ? selectedServings : usual
      saveRecipeToPlanner(
        selectedPlanningDay,
        selectedPlanningMeal,
        recipe.id,
        forThisMeal === usual ? null : forThisMeal,
      )
      setSelectedServings(forThisMeal)

      if (
        currentRecipeId &&
        currentRecipeId !== String(recipe.id) &&
        !isRecipeInPlanner(getSavedPlanner(), Number(currentRecipeId))
      ) {
        if (shoppingList.status().waiting > 0) await refreshShopping()
        await deleteRecipeIngredientsFromShoppingList(Number(currentRecipeId))
      }

      if (
        currentRecipeId &&
        currentRecipeId !== String(recipe.id) &&
        isRecipeInPlanner(getSavedPlanner(), Number(currentRecipeId))
      ) {
        // La recette remplacée reste prévue un autre jour : il en faut moins.
        const replaced = allRecipes.find((item) => String(item.id) === currentRecipeId)
        if (replaced) {
          await syncPlannedRecipes([
            { recipe: replaced, servings: plannedServings(getSavedPlanner(), replaced) },
          ])
        }
      }

      await syncPlannedRecipes([
        { recipe, servings: plannedServings(getSavedPlanner(), recipe) },
      ])
      const people = `${forThisMeal} personne${forThisMeal > 1 ? 's' : ''}`

      if (currentRecipeId && currentRecipeId !== String(recipe.id)) {
        showSuccessMessage(
          `Recette remplacée dans le planning pour ${dayLabel.toLowerCase()} ${mealLabel.toLowerCase()}.`,
        )
      } else {
        showSuccessMessage(
          `Recette ajoutée au planning pour ${people}. La liste de courses est à jour.`,
        )
      }
    } catch (error) {
      console.error(error)

      hideSuccessMessage()

      setErrorMessage(
        'La recette a peut-être été ajoutée au planning, mais impossible d’ajouter les ingrédients à la liste de courses.',
      )
    }
  }

  function chooseServings(value: number) {
    servingsTouched.current = true
    setSelectedServings(Math.max(1, value))
  }

  function decreaseServings() {
    chooseServings(selectedServings - 1)
  }

  function increaseServings() {
    chooseServings(selectedServings + 1)
  }

  function resetServings() {
    if (!recipe) return

    chooseServings(recipe.servings)
  }

  function openGuidedCooking() {
    if (!recipe || recipe.steps.length === 0) return

    // Des minuteurs tournent encore, ou la recette vient d'être modifiée : on reprend là où on s'était arrêté.
    if (timers.timers.length === 0 && !isCookingPaused) {
      setPreparedIngredients([])
      setCurrentStepIndex(0)
      setIsCooked(false)
    }
    setIsCookingPaused(false)
    setGuidedCookingOpen(true)
  }

  function closeGuidedCooking() {
    // Les minuteurs lancés continuent et sonnent même une fois l'écran quitté.
    setGuidedCookingOpen(false)
  }

  function goToPreviousStep() {
    setCurrentStepIndex((currentIndex) => Math.max(currentIndex - 1, 0))
  }

  function goToNextStep() {
    if (!recipe) return

    setCurrentStepIndex((currentIndex) =>
      Math.min(currentIndex + 1, recipe.steps.length - 1),
    )
  }

  /** Un lien vers une recette privée ne s'ouvre pas chez les autres : on demande d'abord avec qui la partager. */
  async function confirmShared(): Promise<RecipeStatus | null> {
    if (!recipe) return null
    if (!isOwner || recipe.status !== 'draft') return recipe.status

    const warnings = publishWarnings({ ...recipe, hasPhoto: true, minutes: recipe.prepTime + recipe.cookTime })
    const status = (await choose({
      title: 'Avec qui la partager ?',
      message: [
        'Cette recette est privée : le lien ne marche que pour vous. Vos amis sont les personnes que vous suivez et qui vous suivent.',
        ...warnings,
      ].join('\n\n'),
      choices: [
        { value: 'friends', label: 'Mes amis seulement' },
        { value: 'published', label: 'Tout le monde' },
      ],
    })) as RecipeStatus | null
    if (!status) return null

    try {
      await setRecipeStatus(recipe.id, status)
      setRecipe({ ...recipe, status })
      return status
    } catch (error) {
      console.error(error)
      setErrorMessage(`La recette est restée privée. ${saveAdvice(error)}`)
      return null
    }
  }

  async function handleCopyLink() {
    const status = await confirmShared()
    if (status) await copyLink(status)
  }

  async function copyLink(status: RecipeStatus) {
    try {
      await navigator.clipboard.writeText(window.location.href)

      setErrorMessage('')
      showSuccessMessage(
        status === 'friends'
          ? 'Lien copié. Il s’ouvre seulement pour les amis de l’auteur, une fois connectés.'
          : 'Lien copié dans le presse-papiers.',
        status === 'friends' ? 5000 : 2500,
      )
    } catch (error) {
      console.error(error)

      hideSuccessMessage()
      setErrorMessage('Impossible de copier le lien.')
    }
  }

  async function handleShare() {
    const status = await confirmShared()
    if (!recipe || !status) return

    const url = window.location.href
    const shareData: ShareData = {
      title: recipe.title,
      // La description est déjà dans l'aperçu du lien : ici, le titre suffit.
      text: recipe.title,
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

    await copyLink(status)
  }

  function handlePrint() {
    window.print()
  }

  if (invalidRecipeId) {
    return (
      <section className="bg-white px-6 py-10 rounded-3xl shadow-sm">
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
      <section className="bg-white px-6 py-10 rounded-3xl shadow-sm">
        <Alert tone="error" className="mb-6">
          {errorMessage || (
            <>
              Recette introuvable. Si un ami vous a envoyé ce lien, elle est peut-être réservée à ses amis
              {user ? ' : suivez-vous l’un l’autre pour la voir.' : ' : connectez-vous pour la voir.'}
            </>
          )}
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

  const authorName = publicName(authorProfile?.username)
  const authorBio = publicBio(authorProfile?.bio)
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
  // Le bouton « revenir en cuisine » montre un minuteur terminé, sinon le prochain à sonner.
  const nextTimer = timers.timers.some((timer) => timer.remaining === 0)
    ? undefined
    : [...timers.timers].sort((a, b) => a.remaining - b.remaining)[0]

  const guidedProgress =
    recipe.steps.length > 0
      ? Math.round(((currentStepIndex + 1) / recipe.steps.length) * 100)
      : 0

  return (
    <>
    <RecipeSeo recipe={recipe} authorName={authorProfile ? authorName : undefined} />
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
          timers={timers}
          goToPreviousStep={goToPreviousStep}
          handleMarkCooked={handleMarkCooked}
          goToNextStep={goToNextStep}
        />
      )}

      <section className="space-y-8 sm:space-y-10 print:hidden">
        <div className="print:hidden">
          <Link
            to="/recipes"
            className="pop-btn pop-btn-secondary w-full sm:w-auto"
          >
            ← Retour aux recettes
          </Link>
        </div>

        {(timers.timers.length > 0 || isCookingPaused) && !guidedCookingOpen && (
          <button
            type="button"
            onClick={openGuidedCooking}
            className="fixed bottom-24 left-4 right-4 z-[80] rounded-full bg-honey px-5 py-3 text-sm font-black tabular-nums text-espresso shadow-md transition hover:bg-honey-soft print:hidden sm:bottom-6 sm:left-6 sm:right-auto"
          >
            {nextTimer
              ? `⏱️ Reste ${formatTimerTime(nextTimer.remaining)} · revenir en cuisine`
              : timers.timers.length > 0
                ? '⏱️ Minuteur terminé · revenir en cuisine'
                : `Étape ${currentStepIndex + 1} sur ${recipe.steps.length} · revenir en cuisine`}
          </button>
        )}

        {successMessage && (
          <div className="fixed bottom-24 left-4 right-4 z-[90] rounded-2xl bg-espresso px-5 py-4 text-sm font-bold text-white print:hidden sm:bottom-6 sm:left-auto sm:right-6 sm:max-w-sm shadow-lg">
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
          setSelectedServings={chooseServings}
          scaledIngredients={scaledIngredients}
          allRecipes={allRecipes}
          handleAddIngredientToShoppingList={handleAddIngredientToShoppingList}
          addingIngredientIndex={addingIngredientIndex}
          openGuidedCooking={openGuidedCooking}
        />

        </div>
          <div>
              <RecipeNutritionCard recipe={recipe} selectedServings={selectedServings} />

              {user && (
                <div className="mt-7 bg-white print:hidden sm:mt-8 rounded-3xl shadow-sm p-5 md:p-6">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-honey-soft text-2xl">
                      📝
                    </span>

                    <div>
                      <h3 className="text-lg text-stone-950">
                        Mes notes
                      </h3>
                      <p className="text-sm text-stone-500">
                        Privé&nbsp;: visible de vous seul.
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
                    className="mt-4 pop-field"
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
                    className="pop-btn pop-btn-primary mt-3 w-full"
                  >
                    {savingNote ? 'Enregistrement...' : 'Enregistrer ma note'}
                  </button>
                </div>
              )}

              <div className="mt-7 bg-white print:hidden sm:mt-8 rounded-3xl shadow-sm p-5 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="pop-eyebrow">
                      Planning de semaine
                    </p>

                    <h2 className="mt-2 text-stone-950 text-2xl">
                      Ajouter cette recette au planning
                    </h2>

                    <p className="mt-2 text-sm leading-6 text-stone-600 sm:text-base">
                      Choisissez un jour et un repas pour retrouver cette recette
                      dans votre planning.
                    </p>
                  </div>

                  <Link
                    to="/planning"
                    className="pop-btn pop-btn-secondary w-full sm:w-auto"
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
        setChosenPlanningDay(event.target.value as DayKey)
      }
      aria-label="Jour du planning"
    >
      {DAYS.map((day) => (
        <option key={day.key} value={day.key}>
          {day.key === today ? `${day.label} (aujourd’hui)` : day.label}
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
              <p className="pop-eyebrow">Recettes liées</p>

              <h2 className="text-stone-950 text-2xl">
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
              <p className="pop-eyebrow">Suggestions</p>

              <h2 className="text-stone-950 text-2xl">
                Recettes similaires
              </h2>

              <p className="mt-2 text-sm leading-6 text-stone-600 sm:text-base">
                Un ingrédient, une catégorie ou une occasion en commun.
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