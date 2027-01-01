import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import Mipop from '../components/Mipop'
import PlannerPrintView from '../components/planner/PlannerPrintView'
import PlannerWeekGrid from '../components/planner/PlannerWeekGrid'
import RecipeMiniCard from '../components/planner/RecipeMiniCard'
import RecipePickerModal from '../components/planner/RecipePickerModal'
import TableSizeCard from '../components/planner/TableSizeCard'
import { refreshShopping, shoppingList } from '../lib/shoppingSync'
import {
  getTableSize,
  mealPeople,
  peopleLabel,
  peopleOf,
  plannedServings,
  saveTableSize,
} from '../lib/tableSize'
import { saveAdvice } from '../lib/saveAdvice'
import Alert from '../components/ui/Alert'
import Button from '../components/ui/Button'
import { useDialogs } from '../context/dialogContext'
import Select from '../components/ui/Select'
import { useAuth } from '../context/useAuth'
import {
  PLANNER_CHANGE_EVENT,
  persistPlanner,
  placeRecipe,
  forgetPeople,
  MEALS,
  MAIN_MEALS_PER_WEEK,
  countPlanned,
  createEmptyPlanner,
  getSavedPlanner,
  getAllPlannedRecipeIds,
  isRecipeInPlanner,
  daysFrom,
  describeDays,
  getDayLabel,
  getMealLabel,
  type MealKey,
  type MealPlannerState,
} from '../lib/weeklyPlanner'
import { useToday } from '../lib/useToday'
import { useStoredValue } from '../lib/useStoredValue'
import { getRecipesWithMine } from '../services/recipes'
import {
  getCollectionRecipes,
  getCollections,
  type RecipeCollection,
} from '../services/collections'
import {
  deleteRecipeIngredientsFromShoppingList,
  syncPlannedRecipes,
} from '../services/shoppingList'
import {
  countEmptyMains,
  generateWeeklyPlan,
  getMainRecipeIds,
  placedRecipeIds,
  recipesToCheck,
} from '../lib/weeklyPlanGenerator'
import { getRecipeNutrition, formatEuro } from '../lib/recipeNutrition'
import { useNutritionPreference } from '../lib/nutritionPreference'
import { matchesCategory, searchRecipes } from '../lib/recipeFilter'
import {
  ALLERGY_NOTICE,
  describeToCheck,
  DIET_OPTIONS,
  getRecipeDiets,
  needsAllergyNotice,
  type DietKey,
} from '../lib/dietFilters'
import { findBatchCookingGroups } from '../lib/batchCooking'
import type { Recipe, RecipeCategory } from '../types/recipe'
import DayKcalChart from '../components/charts/DayKcalChart'
import SegmentedBar from '../components/charts/SegmentedBar'
import { categorySlot, seriesColor, seriesText } from '../components/charts/chartColors'
import { buildCategoryMix, buildWeekNutrition, plannedMeals, varietyAdvice } from '../lib/chartData'

const LAST_PLAN_IDS_KEY = 'carnet-recettes-last-plan-ids'

type DayKey =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday'

/** Dernier remplissage, pour compléter avec les mêmes recettes et les mêmes régimes. */
type LastFill = { pool: Recipe[]; days: DayKey[]; diets: DietKey[]; economical: boolean }

type OpenPickerSlot = { day: DayKey; meal: MealKey }

const ALL_CATEGORIES_VALUE = 'all'

const DAYS: { key: DayKey; label: string; shortLabel: string; emoji: string }[] =
  [
    { key: 'monday', label: 'Lundi', shortLabel: 'Lun.', emoji: '🌱' },
    { key: 'tuesday', label: 'Mardi', shortLabel: 'Mar.', emoji: '🍅' },
    { key: 'wednesday', label: 'Mercredi', shortLabel: 'Mer.', emoji: '🥕' },
    { key: 'thursday', label: 'Jeudi', shortLabel: 'Jeu.', emoji: '🍋' },
    { key: 'friday', label: 'Vendredi', shortLabel: 'Ven.', emoji: '🍝' },
    { key: 'saturday', label: 'Samedi', shortLabel: 'Sam.', emoji: '🥘' },
    { key: 'sunday', label: 'Dimanche', shortLabel: 'Dim.', emoji: '🍰' },
  ]

// Toutes les écritures passent par `persistPlanner`, seul point synchronisé.
function savePlanner(planner: MealPlannerState) {
  persistPlanner(planner)
}

function getRecipeImage(recipe: Recipe) {
  return recipe.imageUrl || recipe.image || '🍽️'
}

export default function MealPlannerPage() {
  const { user } = useAuth()
  const { choose, confirm } = useDialogs()
  const today = useToday()

  const [recipes, setRecipes] = useState<Recipe[]>([])
  // Le planning du compte arrive pendant ou après l'ouverture de la page. S'il
  // passait inaperçu, le premier repas ajouté effacerait tous les autres.
  const planner = useStoredValue(PLANNER_CHANGE_EVENT, getSavedPlanner)

  const [loading, setLoading] = useState(true)
  const [openPickerSlot, setOpenPickerSlot] = useState<OpenPickerSlot | null>(
    null,
  )
  const [searchValue, setSearchValue] = useState('')
  const [selectedCategory, setSelectedCategory] = useState(ALL_CATEGORIES_VALUE)
  const [syncingRecipeId, setSyncingRecipeId] = useState<Recipe['id'] | null>(
    null,
  )

  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [fetchedCollections, setFetchedCollections] = useState<
    RecipeCollection[]
  >([])
  // Un visiteur déconnecté n'a pas de collections : on le déduit, plutôt que
  // de vider l'état depuis un effet.
  const collections = useMemo(
    () => (user ? fetchedCollections : []),
    [user, fetchedCollections],
  )
  const [planSource, setPlanSource] = useState('all')
  const [generating, setGenerating] = useState(false)

  // Options « intelligentes » de génération.
  const [genDiets, setGenDiets] = useState<DietKey[]>([])
  // Recettes laissées de côté au dernier remplissage : un ingrédient est à vérifier.
  const [leftAside, setLeftAside] = useState<ReturnType<typeof recipesToCheck>>([])
  const [lastFill, setLastFill] = useState<LastFill | null>(null)
  const [genEconomical, setGenEconomical] = useState(false)
  const [genAvoidRepeats, setGenAvoidRepeats] = useState(true)

  function toggleGenDiet(diet: DietKey) {
    setLeftAside([])
    setLastFill(null)
    setGenDiets((current) =>
      current.includes(diet)
        ? current.filter((value) => value !== diet)
        : [...current, diet],
    )
  }

  // Collections de l'utilisateur (source possible pour « Surprends-moi »).
  useEffect(() => {
    if (!user) return

    let ignore = false

    getCollections()
      .then((data) => {
        if (!ignore) setFetchedCollections(data)
      })
      .catch((error) => console.error(error))

    return () => {
      ignore = true
    }
  }, [user])

  useEffect(() => {
    let ignore = false

    getRecipesWithMine()
      .then((data) => {
        if (!ignore) {
          setRecipes(data)
        }
      })
      .catch((error) => {
        console.error(error)

        if (!ignore) {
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

  const recipesById = useMemo(() => {
    return new Map<string, Recipe>(
      recipes.map((recipe) => [String(recipe.id), recipe]),
    )
  }, [recipes])

  const plannedRecipeIds = useMemo(() => {
    const ids = getAllPlannedRecipeIds(planner)
    // Une recette supprimée depuis laisse sa case vide : elle ne compte plus.
    return recipes.length > 0 ? ids.filter((id) => recipesById.has(id)) : ids
  }, [planner, recipes, recipesById])

  const uniquePlannedRecipes = useMemo(() => {
    const uniqueIds = Array.from(new Set(plannedRecipeIds))

    return uniqueIds
      .map((recipeId) => recipesById.get(recipeId))
      .filter((recipe): recipe is Recipe => Boolean(recipe))
  }, [plannedRecipeIds, recipesById])

  const { mainMeals: mainPlannedMealsCount, recipes: plannedMealsCount, days: plannedDaysCount } =
    countPlanned(planner, (id) => recipes.length === 0 || recipesById.has(id))

  const estimatedIngredientsCount = uniquePlannedRecipes.reduce(
    (total, recipe) => total + recipe.ingredients.length,
    0,
  )

  const estimatedCookingTime = plannedRecipeIds.reduce((total, recipeId) => {
    const recipe = recipesById.get(recipeId)

    if (!recipe) return total

    return total + recipe.prepTime + recipe.cookTime
  }, 0)

  const weekCompletion = Math.round((mainPlannedMealsCount / MAIN_MEALS_PER_WEEK) * 100)

  const [tableSize, setTableSize] = useState(getTableSize)

  // Ce que donnerait « Compléter en répétant des plats » : proposé seulement s'il reste de quoi remplir.
  const completed = useMemo(
    () => (lastFill ? generateWeeklyPlan(lastFill.pool, { ...lastFill, base: planner, keepMeals: true, repeat: 'asNeeded' }) : null),
    [lastFill, planner],
  )
  const canComplete =
    lastFill !== null &&
    completed !== null &&
    placedRecipeIds(planner, completed, lastFill.days, true).length > 0
  const peopleFor = (day: DayKey, meal: MealKey, recipe: Recipe) =>
    mealPeople(planner, day, meal, recipe, tableSize)

  // Bilan nutrition + coût de la semaine (estimation, par personne).
  const { blurNutrition } = useNutritionPreference()
  const weekNutrition = useMemo(() => {
    let kcal = 0
    let prot = 0
    let carb = 0
    let fat = 0
    let cost = 0
    let counted = 0
    // Coût des courses : chaque repas pour le nombre de personnes prévu.
    let groceries = 0

    for (const recipeId of plannedRecipeIds) {
      const recipe = recipesById.get(recipeId)
      if (!recipe) continue

      const nutrition = getRecipeNutrition(recipe)
      if (nutrition.recognized === 0) continue

      kcal += nutrition.perServing.kcal
      prot += nutrition.perServing.prot
      carb += nutrition.perServing.carb
      fat += nutrition.perServing.fat
      cost += nutrition.costPerServing
      counted += 1
    }

    for (const recipe of uniquePlannedRecipes) {
      groceries +=
        getRecipeNutrition(recipe).costPerServing * plannedServings(planner, recipe, tableSize)
    }

    return { kcal, prot, carb, fat, cost, counted, groceries }
  }, [plannedRecipeIds, recipesById, uniquePlannedRecipes, planner, tableSize])

  const nutritionDaysDivisor = Math.max(1, plannedDaysCount)

  // Graphiques du bilan : calories par jour et variété des repas.
  const dailyNutrition = useMemo(
    () =>
      buildWeekNutrition(planner, recipesById, (recipe) => {
        const nutrition = getRecipeNutrition(recipe)
        return nutrition.recognized > 0 ? nutrition.perServing : null
      }),
    [planner, recipesById],
  )
  const categoryMix = useMemo(
    () => buildCategoryMix(plannedMeals(planner, recipesById)),
    [planner, recipesById],
  )
  const categorySegments = categoryMix.map((item) => ({
    id: item.category,
    label: item.category,
    share: item.share,
    color: seriesColor(categorySlot(item.category)),
    textColor: seriesText(categorySlot(item.category)),
    detail: `${item.count} repas`,
  }))

  // Astuces batch-cooking : recettes planifiées qui partagent des ingrédients.
  const batchGroups = useMemo(
    () => findBatchCookingGroups(uniquePlannedRecipes),
    [uniquePlannedRecipes],
  )

  const filteredRecipes = useMemo(() => {
    const category =
      selectedCategory === ALL_CATEGORIES_VALUE
        ? null
        : (selectedCategory as RecipeCategory)

    return searchRecipes(recipes, searchValue).filter(
      (recipe) => !category || matchesCategory(recipe, category),
    )
  }, [recipes, searchValue, selectedCategory])

  function clearMessages() {
    setErrorMessage('')
    setSuccessMessage('')
  }

  const tableTimer = useRef<number | undefined>(undefined)

  /** Curseur : on attend que le geste soit fini avant d'écrire. */
  function changeTableSize(size: number | null) {
    setTableSize(size)
    window.clearTimeout(tableTimer.current)
    tableTimer.current = window.setTimeout(() => void applyTableSize(size), 700)
  }

  async function applyTableSize(size: number | null) {
    clearMessages()
    try {
      await saveTableSize(size)
      const current = forgetPeople(getSavedPlanner())
      savePlanner(current)
      await syncPlannedRecipes(
        uniquePlannedRecipes
          .filter((recipe) => isRecipeInPlanner(current, recipe.id))
          .map((recipe) => ({ recipe, servings: plannedServings(current, recipe, size) })),
      )
      if (uniquePlannedRecipes.length > 0) {
        setSuccessMessage('Les quantités de la liste de courses sont à jour.')
      }
    } catch (error) {
      console.error(error)
      setErrorMessage(`Le nombre de personnes n’a pas pu être appliqué partout. ${saveAdvice(error)}`)
    }
  }

  async function addRecipeIngredientsAutomatically(recipe: Recipe, nextPlanner: MealPlannerState) {
    if (!user) {
      return false
    }

    try {
      setSyncingRecipeId(recipe.id)

      await syncPlannedRecipes([{ recipe, servings: plannedServings(nextPlanner, recipe, tableSize) }])

      return true
    } catch (error) {
      console.error(error)

      setErrorMessage(
        'La recette a été ajoutée au planning, mais la liste de courses n’a pas pu être mise à jour.',
      )

      return false
    } finally {
      setSyncingRecipeId(null)
    }
  }

  async function removeRecipeIngredientsIfUnused(
    nextPlanner: MealPlannerState,
    recipeId: Recipe['id'],
  ) {
    if (!user) {
      return false
    }

    try {
      if (isRecipeInPlanner(nextPlanner, recipeId)) {
        // Prévue encore un autre jour : il en faut seulement moins.
        const recipe = recipesById.get(String(recipeId))
        if (recipe) {
          await syncPlannedRecipes([{ recipe, servings: plannedServings(nextPlanner, recipe, tableSize) }])
        }
        return true
      }

      // Ce qui vient d'être coché sur ce téléphone doit d'abord partir.
      if (shoppingList.status().waiting > 0) await refreshShopping()
      await deleteRecipeIngredientsFromShoppingList(recipeId)

      return true
    } catch (error) {
      console.error(error)

      setErrorMessage(
        'La recette a été retirée du planning, mais les ingrédients n’ont pas pu être supprimés de la liste de courses.',
      )

      return false
    }
  }

  function openRecipePicker(slot: OpenPickerSlot) {
    setOpenPickerSlot(slot)
    setSearchValue('')
    setSelectedCategory(ALL_CATEGORIES_VALUE)
    clearMessages()
  }

  function closeRecipePicker() {
    setOpenPickerSlot(null)
    setSearchValue('')
    setSelectedCategory(ALL_CATEGORIES_VALUE)
  }

  async function handleChooseRecipe(recipe: Recipe) {
    if (!openPickerSlot) {
      return
    }

    const { day, meal } = openPickerSlot
    const oldRecipeId = planner[day][meal]

    const nextPlanner: MealPlannerState = placeRecipe(planner, day, meal, String(recipe.id))

    savePlanner(nextPlanner)
    closeRecipePicker()

    clearMessages()

    const shoppingListUpdated = await addRecipeIngredientsAutomatically(recipe, nextPlanner)

    if (oldRecipeId && oldRecipeId !== String(recipe.id)) {
      await removeRecipeIngredientsIfUnused(nextPlanner, Number(oldRecipeId))
    }

    setSuccessMessage(
      shoppingListUpdated
        ? `"${recipe.title}" a été ajouté au planning. La liste de courses a été mise à jour.`
        : user
          ? `"${recipe.title}" a été ajouté au planning.`
          : `"${recipe.title}" a été ajouté au planning. Connectez-vous pour synchroniser la liste de courses.`,
    )

    window.setTimeout(() => {
      setSuccessMessage('')
    }, 3000)
  }

  async function handleRemoveMainRecipe(day: DayKey, meal: MealKey) {
    const recipeId = planner[day][meal]

    if (!recipeId) {
      return
    }

    const nextPlanner: MealPlannerState = placeRecipe(planner, day, meal, '')

    savePlanner(nextPlanner)

    clearMessages()

    const shoppingListUpdated = await removeRecipeIngredientsIfUnused(
      nextPlanner,
      Number(recipeId),
    )

    setSuccessMessage(
      shoppingListUpdated
        ? 'La recette a été retirée du planning. La liste de courses a été mise à jour.'
        : 'La recette a été retirée du planning.',
    )

    window.setTimeout(() => {
      setSuccessMessage('')
    }, 3000)
  }

  /** Enregistre le planning rempli, puis met la liste de courses au même niveau. */
  async function applyFilledPlanner(
    nextPlanner: MealPlannerState,
    { pool, days }: Pick<LastFill, 'pool' | 'days'>,
    keepMeals: boolean,
  ) {
    const placedIds = new Set(placedRecipeIds(planner, nextPlanner, days, keepMeals))
    savePlanner(nextPlanner)

    // Mémorise les recettes de cette semaine pour la prochaine génération.
    try {
      window.localStorage.setItem(
        LAST_PLAN_IDS_KEY,
        JSON.stringify(getMainRecipeIds(nextPlanner)),
      )
    } catch {
      // Stockage indisponible → l'évitement sera simplement sans effet.
    }

    if (!user) return

    // Repas remplacés : leurs courses n'ont plus lieu d'être, ou il en faut moins.
    for (const recipeId of new Set(getAllPlannedRecipeIds(planner))) {
      if (placedIds.has(recipeId)) continue
      const recipe = recipesById.get(recipeId)
      const isUnchanged =
        recipe &&
        plannedServings(planner, recipe, tableSize) === plannedServings(nextPlanner, recipe, tableSize)
      if (!isUnchanged) await removeRecipeIngredientsIfUnused(nextPlanner, Number(recipeId))
    }

    await syncPlannedRecipes(
      pool
        .filter((recipe) => placedIds.has(String(recipe.id)))
        .map((recipe) => ({ recipe, servings: plannedServings(nextPlanner, recipe, tableSize) })),
    )
  }

  /** Les jours à remplir, ou `null` si la personne renonce. Jamais un jour passé sans demander. */
  async function askDaysToFill(): Promise<DayKey[] | null> {
    const fromToday = daysFrom(today)
    const hasMeals = (days: DayKey[]) =>
      days.some((day) => MEALS.some(({ key }) => recipesById.has(planner[day][key])))

    if (today === 'monday') {
      const isSure =
        !hasMeals(fromToday) ||
        (await confirm({
          title: 'Remplir la semaine',
          message: 'Les repas déjà prévus cette semaine seront remplacés.',
          confirmLabel: 'Remplir',
        }))
      return isSure ? fromToday : null
    }

    const pastDays = DAYS.map(({ key }) => key).filter((day) => !fromToday.includes(day))
    const answer = await choose({
      title: 'Remplir la semaine',
      message: [
        hasMeals(fromToday)
          ? `Le remplissage commence aujourd’hui. Les repas déjà prévus ${describeDays(fromToday)} seront remplacés.`
          : 'Le remplissage commence aujourd’hui.',
        hasMeals(pastDays)
          ? 'Les jours passés gardent leurs repas, sauf si vous choisissez toute la semaine.'
          : 'Voulez-vous remplir aussi les jours passés\u00a0?',
      ].join('\n\n'),
      choices: [
        { value: 'today', label: `À partir d’aujourd’hui (${getDayLabel(today).toLowerCase()})` },
        { value: 'week', label: 'Toute la semaine, jours passés compris' },
      ],
    })
    if (!answer) return null
    return answer === 'week' ? DAYS.map(({ key }) => key) : fromToday
  }

  const describeEmpty = (count: number, days: DayKey[], reason: string) =>
    count === 1
      ? `1 déjeuner ou dîner est resté vide ${describeDays(days)}, ${reason}.`
      : `${count} déjeuners et dîners sont restés vides ${describeDays(days)}, ${reason}.`

  async function handleGenerate() {
    const days = await askDaysToFill()
    if (!days) return

    clearMessages()
    setLastFill(null)
    setGenerating(true)

    try {
      let pool = recipes

      if (planSource === 'mine' && user) {
        pool = recipes.filter((recipe) => recipe.userId === user.id)
      } else if (planSource.startsWith('col:')) {
        pool = await getCollectionRecipes(planSource.slice(4))
      }

      // Une recette notée à moitié ne remplit pas un repas.
      pool = pool.filter((recipe) => recipe.ingredients.length > 0)

      if (pool.length === 0) {
        setErrorMessage(
          'Aucune recette dans cette source pour générer un planning.',
        )
        return
      }

      // Éviter les recettes de la semaine précédente (si l'option est active).
      let avoidRecipeIds: Set<number> | undefined
      if (genAvoidRepeats) {
        try {
          const raw = window.localStorage.getItem(LAST_PLAN_IDS_KEY)
          const ids = raw ? (JSON.parse(raw) as number[]) : []
          if (Array.isArray(ids) && ids.length > 0) {
            avoidRecipeIds = new Set(ids)
          }
        } catch {
          avoidRecipeIds = undefined
        }
      }

      const aside = recipesToCheck(pool, genDiets)
      setLeftAside(aside)

      const fill: LastFill = { pool, days, diets: genDiets, economical: genEconomical }
      const nextPlanner = generateWeeklyPlan(pool, {
        ...fill,
        avoidRecipeIds,
        base: planner,
        repeat: genAvoidRepeats ? 'never' : 'some',
      })
      if (placedRecipeIds(planner, nextPlanner, days).length === 0) {
        // Rien à poser : soit aucune recette ne convient, soit elles sont déjà toutes servies avant.
        if (placedRecipeIds(planner, generateWeeklyPlan(pool, fill), days).length > 0) {
          setLastFill(fill)
          setErrorMessage(
            'Les recettes qui conviennent sont déjà toutes prévues plus tôt dans la semaine. Le planning n’a pas été changé.',
          )
          return
        }
        setErrorMessage(
          aside.length > 0
            ? 'Aucune recette de cette source ne respecte les régimes choisis sans réserve. Le planning n’a pas été changé.'
            : 'Aucune recette de cette source ne respecte les régimes choisis. Le planning n’a pas été changé.',
        )
        return
      }

      const emptyMealsCount = countEmptyMains(nextPlanner, days)
      const emptyMealsNote =
        emptyMealsCount > 0
          ? describeEmpty(
              emptyMealsCount,
              days,
              genAvoidRepeats ? 'faute d’assez de recettes différentes' : 'faute de recettes qui conviennent',
            )
          : 'Ajustez ce que vous voulez.'

      setLastFill(fill)
      await applyFilledPlanner(nextPlanner, fill, false)

      setSuccessMessage(
        user
          ? `Repas ajoutés au planning et liste de courses mise à jour. ${emptyMealsNote}`
          : `Repas ajoutés au planning. ${emptyMealsNote} Connectez-vous pour remplir automatiquement la liste de courses.`,
      )
    } catch (error) {
      console.error(error)
      setErrorMessage(`La semaine n’a pas pu être préparée jusqu’au bout. ${saveAdvice(error)}`)
    } finally {
      setGenerating(false)
    }
  }

  /** Remplit les seules cases vides, avec les mêmes recettes et les mêmes régimes. */
  async function handleCompleteByRepeating() {
    if (!lastFill || !completed) return
    clearMessages()
    setGenerating(true)
    try {
      await applyFilledPlanner(completed, lastFill, true)
      const emptyMealsCount = countEmptyMains(completed, lastFill.days)
      setSuccessMessage(
        `Cases complétées avec des plats répétés. ${
          emptyMealsCount > 0
            ? describeEmpty(emptyMealsCount, lastFill.days, 'car un plat n’est jamais servi deux fois le même jour')
            : 'Ajustez ce que vous voulez.'
        }`,
      )
    } catch (error) {
      console.error(error)
      setErrorMessage(`La semaine n’a pas pu être complétée jusqu’au bout. ${saveAdvice(error)}`)
    } finally {
      setGenerating(false)
    }
  }

  async function handleClearPlanning() {
    if (plannedRecipeIds.length === 0) {
      return
    }

    const confirmClear = await confirm({
      title: 'Vider le planning',
      message: 'Voulez-vous vraiment vider tout le planning de la semaine ?',
      confirmLabel: 'Tout vider',
      tone: 'danger',
    })

    if (!confirmClear) {
      return
    }

    const recipeIdsToRemove = Array.from(new Set(plannedRecipeIds))
    const emptyPlanner = createEmptyPlanner()

    savePlanner(emptyPlanner)
    setLastFill(null)

    clearMessages()

    if (user) {
      for (const recipeId of recipeIdsToRemove) {
        await removeRecipeIngredientsIfUnused(emptyPlanner, Number(recipeId))
      }
    }

    setSuccessMessage(
      user
        ? 'Le planning a été vidé. La liste de courses a été mise à jour.'
        : 'Le planning a été vidé.',
    )

    window.setTimeout(() => {
      setSuccessMessage('')
    }, 3000)
  }

  function handlePrintPlanning() {
    window.print()
  }

  return (
    <>
      <PlannerPrintView
        weekCompletion={weekCompletion}
        plannedMealsCount={plannedMealsCount}
        plannedDaysCount={plannedDaysCount}
        estimatedIngredientsCount={estimatedIngredientsCount}
        planner={planner}
        recipesById={recipesById}
        peopleFor={peopleFor}
        days={DAYS}
        meals={MEALS}
      />

      <section className="screen-planning space-y-10">
        <div className="pop-hero">
              <p className="pop-eyebrow">Planning de semaine</p>

              <h1 className="pop-title">
                Les repas de la semaine, prévus d’avance
              </h1>

              <p className="mt-6 max-w-xl text-lg leading-8 text-stone-600">
                Prévoyez vos déjeuners, vos dîners et vos petites envies de la
                semaine. Le carnet peut aussi alimenter automatiquement votre liste
                de courses.
              </p>

              <div className="mt-8 p-5 rounded-2xl border border-stone-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-black uppercase tracking-wide text-orange-600">
                      Progression
                    </p>

                    <p className="mt-1 text-2xl font-black text-stone-950">
                      {weekCompletion}&nbsp;% de la semaine remplie
                    </p>
                  </div>

                  <span className="rounded-full bg-orange-100 px-4 py-2 text-sm font-black text-orange-700">
                    {mainPlannedMealsCount} sur {MAIN_MEALS_PER_WEEK} déjeuners et dîners
                  </span>
                </div>

                <div className="mt-5 rounded-full bg-cream-200 p-1.5">
                  <div
                    className="h-4 rounded-full bg-orange-500 transition-all"
                    style={{ width: `${weekCompletion}%` }}
                  />
                </div>
              </div>

              {plannedRecipeIds.length > 0 && (
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="p-3 md:p-4 rounded-2xl border border-stone-200 bg-white">
                    <p className="text-3xl font-black text-orange-600">
                      {plannedMealsCount}
                    </p>
                    <p className="mt-1 text-sm font-bold text-stone-700">
                      {plannedMealsCount > 1 ? 'recettes prévues' : 'recette prévue'}
                    </p>
                  </div>

                  <div className="p-3 md:p-4 rounded-2xl border border-stone-200 bg-white">
                    <p className="text-3xl font-black text-green-800">
                      {plannedDaysCount}
                    </p>
                    <p className="mt-1 text-sm font-bold text-stone-700">
                      {plannedDaysCount > 1 ? 'jours' : 'jour'}
                    </p>
                  </div>

                  <div className="p-3 md:p-4 rounded-2xl border border-stone-200 bg-white">
                    <p className="text-3xl font-black text-stone-950">
                      {estimatedIngredientsCount}
                    </p>
                    <p className="mt-1 text-sm font-bold text-stone-700">
                      ingrédients
                    </p>
                  </div>

                  <div className="p-3 md:p-4 rounded-2xl border border-stone-200 bg-white">
                    <p className="text-3xl font-black text-stone-950">
                      {estimatedCookingTime}
                    </p>
                    <p className="mt-1 text-sm font-bold text-stone-700">
                      minutes
                    </p>
                  </div>
                </div>
              )}

              {user && <TableSizeCard value={tableSize} onChange={changeTableSize} />}

              <div className="mt-6 flex flex-wrap gap-3">
                <Button to="/shopping-list">
                  Voir ma liste de courses
                </Button>

                <Button to="/recipes" variant="secondary">
                  Parcourir les catégories
                </Button>

                {plannedRecipeIds.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={handlePrintPlanning}
                      className="pop-btn pop-btn-secondary"
                    >
                      Imprimer le planning
                    </button>

                    <button
                      type="button"
                      onClick={handleClearPlanning}
                      className="pop-btn pop-btn-danger"
                    >
                      Vider le planning
                    </button>
                  </>
                )}
              </div>

              {!user && (
                <div className="mt-6 p-4 text-sm font-bold leading-6 text-stone-600 rounded-2xl border border-stone-200 bg-stone-50">
                  💡 Votre planning est enregistré sur cet appareil. Connectez-vous
                  pour synchroniser automatiquement la liste de courses.
                </div>
              )}
            </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
              {!loading && plannedRecipeIds.length === 0 && (
                <div className="pop-card flex items-center gap-4 sm:gap-6">
                  <Mipop nom="bip" pose="idee" decoratif className="h-28 w-auto shrink-0 sm:h-32" />
                  <div className="min-w-0">
                    <h2 className="text-xl text-stone-950">
                      Prévoyez quelques repas, la liste de courses suivra
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-stone-600">
                      Choisissez une recette dans un des jours plus bas, ou
                      remplissez la semaine avec «&nbsp;Surprenez-moi&nbsp;».
                    </p>
                  </div>
                </div>
              )}

              {weekNutrition.counted > 0 && (
                <div className="pop-card">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-lg">
                        📊
                      </span>
                      <p className="font-black text-stone-950">
                        Bilan de la semaine
                      </p>
                    </div>
                    <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-black text-orange-700">
                      ≈ par personne
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {!blurNutrition && (
                      <>
                        <div className="p-4 rounded-2xl border border-stone-200 bg-white">
                          <p className="text-2xl font-black text-orange-600">
                            {weekNutrition.kcal.toLocaleString('fr-FR')}
                          </p>
                          <p className="mt-1 text-sm font-bold text-stone-600">
                            kcal / semaine
                          </p>
                        </div>
                        <div className="p-4 rounded-2xl border border-stone-200 bg-white">
                          <p className="text-2xl font-black text-stone-900">
                            {Math.round(
                              weekNutrition.kcal / nutritionDaysDivisor,
                            ).toLocaleString('fr-FR')}
                          </p>
                          <p className="mt-1 text-sm font-bold text-stone-600">
                            kcal / jour
                          </p>
                        </div>
                      </>
                    )}

                    <div className="p-4 rounded-2xl border border-stone-200 bg-white">
                      <p className="text-2xl font-black text-green-700">
                        {formatEuro(weekNutrition.cost)}
                      </p>
                      <p className="mt-1 text-sm font-bold text-stone-600">
                        coût / semaine
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl border border-stone-200 bg-white">
                      <p className="text-2xl font-black text-stone-900">
                        {formatEuro(weekNutrition.cost / nutritionDaysDivisor)}
                      </p>
                      <p className="mt-1 text-sm font-bold text-stone-600">
                        coût / jour
                      </p>
                    </div>
                  </div>

                  <p className="mt-3 text-sm font-semibold text-stone-600">
                    Pour toutes les personnes prévues&nbsp;:{' '}
                    <span className="font-black text-stone-900">
                      {formatEuro(weekNutrition.groceries)}
                    </span>{' '}
                    sur la semaine
                  </p>

                  {!blurNutrition && (
                    <>
                      <p className="mt-3 text-sm font-semibold text-stone-600">
                        Moyenne / jour&nbsp;: 💪 {Math.round(weekNutrition.prot / nutritionDaysDivisor)} g ·
                        🌾 {Math.round(weekNutrition.carb / nutritionDaysDivisor)} g ·
                        🫒 {Math.round(weekNutrition.fat / nutritionDaysDivisor)} g
                      </p>
                      {dailyNutrition.peakIndex >= 0 && (
                        <div className="mt-5">
                          <p className="mb-6 text-sm font-black text-stone-950">
                            Calories, jour par jour
                          </p>
                          <DayKcalChart week={dailyNutrition} />
                        </div>
                      )}
                    </>
                  )}

                  <p className="mt-2 text-xs leading-5 text-stone-500">
                    Estimation sur {weekNutrition.counted} repas planifié
                    {weekNutrition.counted > 1 ? 's' : ''} (ingrédients reconnus).
                  </p>
                </div>
              )}

              {categorySegments.length > 0 && (
                <div className="pop-card">
                  <div className="flex items-center gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-lg">
                      🥗
                    </span>
                    <p className="font-black text-stone-950">Variété de la semaine</p>
                  </div>
                  <p className="mb-4 mt-1 text-sm leading-6 text-stone-600">
                    {varietyAdvice(
                      categoryMix,
                      plannedMeals(planner, recipesById).some(({ recipe }) =>
                        ['Plat', 'Entrée', 'Végétarien'].includes(recipe.category) &&
                        getRecipeDiets(recipe).vegetarian,
                      ),
                    )}
                  </p>
                  <SegmentedBar segments={categorySegments} label="Repas planifiés par catégorie" />
                </div>
              )}

              {batchGroups.length > 0 && (
                <div className="pop-card">
                  <div className="flex items-center gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-lg">
                      🧑‍🍳
                    </span>
                    <p className="font-black text-stone-950">
                      Astuces batch-cooking
                    </p>
                  </div>
                  <p className="mt-1 text-sm leading-6 text-stone-600">
                    Ces recettes partagent des ingrédients&nbsp;: préparez-les ensemble
                    pour gagner du temps et limiter le gaspillage.
                  </p>

                  <ul className="mt-3 space-y-2.5">
                    {batchGroups.map((group) => (
                      <li
                        key={group.recipes.map((r) => r.id).join('-')}
                        className="p-3 rounded-2xl border border-stone-200 bg-white"
                      >
                        <p className="text-sm font-bold text-stone-900">
                          {group.recipes.map((r) => r.title).join(' + ')}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-orange-700">
                          En commun&nbsp;: {group.shared.slice(0, 4).join(', ')}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pop-card">
                <p className="font-black text-stone-950">🎲 Surprenez-moi</p>
                <p className="mt-1 text-sm leading-6 text-stone-600">
                  Remplit les repas à partir d’aujourd’hui, ainsi que votre liste
                  de courses. Vous ajustez ensuite ce que vous voulez.
                </p>

                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <Select
                    value={planSource}
                    onChange={(event) => {
                      setPlanSource(event.target.value)
                      setLeftAside([])
                      setLastFill(null)
                    }}
                    aria-label="Source des recettes"
                    wrapperClassName="min-w-0 flex-1"
                  >
                    <option value="all">Toutes les recettes</option>
                    {user && <option value="mine">Mes recettes</option>}
                    {collections.map((collection) => (
                      <option key={collection.id} value={`col:${collection.id}`}>
                        {collection.emoji} {collection.name}
                      </option>
                    ))}
                  </Select>

                  <Button
                    type="button"
                    onClick={handleGenerate}
                    disabled={generating}
                    className="shrink-0"
                  >
                    {generating ? 'Remplissage…' : '🎲 Remplir la semaine'}
                  </Button>
                </div>

                {canComplete && (
                  <Alert tone="info" className="mt-3">
                    <p>Il reste des cases vides {describeDays(lastFill.days)}.</p>
                    <Button
                      type="button"
                      variant="secondary"
                      className="mt-3"
                      onClick={() => void handleCompleteByRepeating()}
                      disabled={generating}
                    >
                      Compléter en répétant des plats
                    </Button>
                  </Alert>
                )}

                <div className="mt-4 space-y-3 border-t border-bark pt-4">
                  <div>
                    <p className="text-xs font-black uppercase tracking-wide text-stone-500">
                      Régimes
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {DIET_OPTIONS.map((option) => {
                        const active = genDiets.includes(option.key)
                        return (
                          <button
                            key={option.key}
                            type="button"
                            onClick={() => toggleGenDiet(option.key)}
                            aria-pressed={active}
                            className={`rounded-full px-3 py-1.5 text-sm font-bold ring-1 transition ${
                              active
                                ? 'bg-orange-500 text-espresso ring-orange-500'
                                : 'bg-white text-stone-700 ring-bark hover:bg-orange-50'
                            }`}
                          >
                            {option.emoji} {option.label}
                          </button>
                        )
                      })}
                    </div>

                    {needsAllergyNotice(genDiets) && (
                      <Alert tone="warning" className="mt-3">
                        {ALLERGY_NOTICE}
                      </Alert>
                    )}

                    {leftAside.length > 0 && (
                      <div className="mt-3 rounded-2xl border border-bark bg-white p-4 text-sm leading-6">
                        <p className="font-bold text-stone-950">
                          {leftAside.length > 1
                            ? `${leftAside.length} recettes à vérifier n’ont pas été ajoutées`
                            : 'Une recette à vérifier n’a pas été ajoutée'}
                        </p>
                        <ul className="mt-2 space-y-2">
                          {leftAside.slice(0, 5).map(({ recipe, toCheck }) => (
                            <li key={recipe.id}>
                              <Link to={`/recipes/${recipe.id}`} className="font-bold text-orange-700 underline">
                                {recipe.title}
                              </Link>
                              <span className="block text-stone-700">{describeToCheck(toCheck)}</span>
                            </li>
                          ))}
                        </ul>
                        {leftAside.length > 5 && (
                          <Link
                            to={`/recipes?regimes=${genDiets.join(',')}`}
                            className="mt-2 inline-block font-bold text-orange-700 underline"
                          >
                            Voir toutes les recettes à vérifier
                          </Link>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setGenEconomical((value) => !value)}
                      aria-pressed={genEconomical}
                      className={`rounded-full px-3 py-1.5 text-sm font-bold ring-1 transition ${
                        genEconomical
                          ? 'bg-green-700 text-white ring-green-700'
                          : 'bg-white text-stone-700 ring-bark hover:bg-orange-50'
                      }`}
                    >
                      💰 Mode éco
                    </button>
                    <button
                      type="button"
                      onClick={() => setGenAvoidRepeats((value) => !value)}
                      aria-pressed={genAvoidRepeats}
                      className={`rounded-full px-3 py-1.5 text-sm font-bold ring-1 transition ${
                        genAvoidRepeats
                          ? 'bg-orange-500 text-espresso ring-orange-500'
                          : 'bg-white text-stone-700 ring-bark hover:bg-orange-50'
                      }`}
                    >
                      🔁 Éviter les répétitions
                    </button>
                  </div>
                </div>
              </div>
        </div>

        {errorMessage && (
          <Alert tone="error">
            <p className="font-bold">{errorMessage}</p>
          </Alert>
        )}

        {successMessage && (
          <Alert tone="success">
            <p className="font-bold">{successMessage}</p>
          </Alert>
        )}

        {uniquePlannedRecipes.length > 0 && (
          <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="pop-eyebrow">Récapitulatif</p>

                <h2 className="text-stone-950 text-2xl">
                  Recettes prévues cette semaine
                </h2>

                <p className="mt-2 text-stone-600">
                  Toutes les recettes déjà placées dans votre planning.
                </p>
              </div>

              <Button to="/shopping-list">
                Préparer les courses
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {uniquePlannedRecipes.map((recipe) => (
                <RecipeMiniCard
                  key={recipe.id}
                  recipe={recipe}
                  people={peopleLabel(peopleOf(planner, recipe, tableSize))}
                  getRecipeImage={getRecipeImage}
                />
              ))}
            </div>
          </section>
        )}

        <PlannerWeekGrid
          loading={loading}
          today={today}
          days={DAYS}
          meals={MEALS}
          planner={planner}
          recipesById={recipesById}
          peopleFor={peopleFor}
          getRecipeImage={getRecipeImage}
          onPick={(day, meal) => openRecipePicker({ day, meal })}
          onRemove={handleRemoveMainRecipe}
        />
      </section>

      {openPickerSlot && (
        <RecipePickerModal
          title={`${getDayLabel(openPickerSlot.day)}, ${getMealLabel(
            openPickerSlot.meal,
          )}`}
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
          allCategoriesValue={ALL_CATEGORIES_VALUE}
          filteredRecipes={filteredRecipes}
          syncingRecipeId={syncingRecipeId}
          getRecipeImage={getRecipeImage}
          onClose={closeRecipePicker}
          onChooseRecipe={handleChooseRecipe}
        />
      )}
    </>
  )
}