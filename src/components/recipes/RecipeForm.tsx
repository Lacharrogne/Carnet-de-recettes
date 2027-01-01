import { formatMinutes, sliderValueOf } from '../../lib/kitchenDuration'
import { LONG_RANGE_CURVE } from '../../lib/sliderValues'
import { publishWarnings } from '../../lib/publishChecks'
import { searchRecipes } from '../../lib/recipeFilter'
import { wholeNumber } from '../../lib/wholeNumber'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'

import {
  DEFAULT_RECIPE_CATEGORY,
  RECIPE_CATEGORIES,
  RECIPE_DIFFICULTIES,
  RECIPE_TAG_GROUPS,
} from '../../data/recipeOptions'
import type { Difficulty, Recipe, RecipeCategory, RecipeStatus } from '../../types/recipe'
import {
  clearRecipeDraftSnapshot,
  loadRecipeDraftSnapshot,
  saveRecipeDraftSnapshot,
  snapshotHasContent,
} from '../../lib/recipeDraftAutosave'
import Alert from '../ui/Alert'
import { EmojiPicker } from '../ui/EmojiPicker'
import { PopSlider } from '../ui/PopSlider'
import ImageCropper from './ImageCropper'
import RecipePrivacyChoice from './RecipePrivacyChoice'

export type RecipeFormValues = {
  title: string
  category: RecipeCategory
  difficulty: Difficulty
  prepTime: number
  cookTime: number
  servings: number
  description: string
  image: string
  tags: string[]
  ingredients: string[]
  steps: string[]
  relatedRecipeIds: number[]
  status: RecipeStatus
  imageFile: File | null
}

type RecipeFormProps = {
  initialValues?: Recipe
  submitLabel: string
  isSubmitting: boolean
  errorMessage: string
  // Autres recettes proposées pour créer des liens manuels.
  availableRecipes?: Recipe[]
  onSubmit: (values: RecipeFormValues) => Promise<void>
  // Sauvegarde automatique locale du formulaire (création uniquement).
  autosave?: boolean
}

const inputClass = 'pop-field'

const labelClass = 'mb-2 block text-sm font-semibold text-hazel sm:text-base'

const sectionClass = 'pop-card'

const smallButtonClass = 'pop-btn pop-btn-secondary pop-btn-sm'

export default function RecipeForm({
  initialValues,
  submitLabel,
  isSubmitting,
  errorMessage,
  availableRecipes = [],
  onSubmit,
  autosave = false,
}: RecipeFormProps) {
  const ingredientInputRefs = useRef<Array<HTMLInputElement | null>>([])
  const stepTextareaRefs = useRef<Array<HTMLTextAreaElement | null>>([])
  const ingredientFocusIndexRef = useRef<number | null>(null)
  const stepFocusIndexRef = useRef<number | null>(null)

  // Sauvegarde auto (locale) : uniquement en création (pas en édition).
  const autosaveEnabled = autosave && !initialValues
  const restoredSnapshot = useMemo(
    () => (autosaveEnabled ? loadRecipeDraftSnapshot() : null),
    [autosaveEnabled],
  )

  const [title, setTitle] = useState(
    initialValues?.title ?? restoredSnapshot?.title ?? '',
  )
  const [titleError, setTitleError] = useState('')
  const [restoredNotice, setRestoredNotice] = useState(() =>
    snapshotHasContent(restoredSnapshot),
  )

  const [category, setCategory] = useState<RecipeCategory>(
    initialValues?.category ??
      (restoredSnapshot?.category as RecipeCategory) ??
      DEFAULT_RECIPE_CATEGORY,
  )

  // Privée tant que la personne ne choisit pas de la partager.
  const [status, setStatus] = useState<RecipeStatus>(
    initialValues?.status ?? restoredSnapshot?.status ?? 'draft',
  )

  const [difficulty, setDifficulty] = useState<Difficulty>(
    initialValues?.difficulty ??
      (restoredSnapshot?.difficulty as Difficulty) ??
      'Facile',
  )

  const [prepTime, setPrepTime] = useState(
    initialValues ? String(initialValues.prepTime) : restoredSnapshot?.prepTime ?? '',
  )

  const [cookTime, setCookTime] = useState(
    initialValues ? String(initialValues.cookTime) : restoredSnapshot?.cookTime ?? '',
  )

  const [servings, setServings] = useState(
    initialValues
      ? String(initialValues.servings)
      : restoredSnapshot?.servings ?? '1',
  )

  const [description, setDescription] = useState(
    initialValues?.description ?? restoredSnapshot?.description ?? '',
  )

  const [image, setImage] = useState(
    initialValues?.image ?? restoredSnapshot?.image ?? '🍽️',
  )

  const [selectedTags, setSelectedTags] = useState<string[]>(
    initialValues?.tags ?? restoredSnapshot?.tags ?? [],
  )

  const [ingredients, setIngredients] = useState<string[]>(
    initialValues?.ingredients?.length
      ? initialValues.ingredients
      : restoredSnapshot?.ingredients?.length
        ? restoredSnapshot.ingredients
        : [''],
  )

  const [steps, setSteps] = useState<string[]>(
    initialValues?.steps?.length
      ? initialValues.steps
      : restoredSnapshot?.steps?.length
        ? restoredSnapshot.steps
        : [''],
  )

  const [relatedRecipeIds, setRelatedRecipeIds] = useState<number[]>(
    initialValues?.relatedRecipeIds ?? restoredSnapshot?.relatedRecipeIds ?? [],
  )

  const [relatedSearch, setRelatedSearch] = useState('')

  const [imageFile, setImageFile] = useState<File | null>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)

  const previewUrl = useMemo(() => {
    if (!imageFile) return null

    return URL.createObjectURL(imageFile)
  }, [imageFile])

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  useEffect(() => {
    const indexToFocus = ingredientFocusIndexRef.current

    if (indexToFocus === null) return

    const inputToFocus = ingredientInputRefs.current[indexToFocus]

    if (inputToFocus) {
      inputToFocus.focus()
      inputToFocus.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
      ingredientFocusIndexRef.current = null
    }
  }, [ingredients.length])

  useEffect(() => {
    const indexToFocus = stepFocusIndexRef.current

    if (indexToFocus === null) return

    const textareaToFocus = stepTextareaRefs.current[indexToFocus]

    if (textareaToFocus) {
      textareaToFocus.focus()
      textareaToFocus.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
      stepFocusIndexRef.current = null
    }
  }, [steps.length])

  const totalTime = useMemo(() => {
    const prepTimeNumber = sliderValueOf(prepTime) ?? 0
    const cookTimeNumber = sliderValueOf(cookTime) ?? 0

    return prepTimeNumber + cookTimeNumber
  }, [prepTime, cookTime])

  // Recettes pouvant être liées (toutes sauf celle en cours d'édition).
  const linkableRecipes = useMemo(
    () =>
      availableRecipes.filter((recipe) => recipe.id !== initialValues?.id),
    [availableRecipes, initialValues?.id],
  )

  const selectedRelatedRecipes = useMemo(
    () =>
      relatedRecipeIds
        .map((id) => linkableRecipes.find((recipe) => recipe.id === id))
        .filter((recipe): recipe is Recipe => Boolean(recipe)),
    [relatedRecipeIds, linkableRecipes],
  )

  const relatedSearchResults = useMemo(() => {
    if (!relatedSearch.trim()) return []

    return searchRecipes(linkableRecipes, relatedSearch)
      .filter((recipe) => !relatedRecipeIds.includes(recipe.id))
      .slice(0, 6)
  }, [relatedSearch, linkableRecipes, relatedRecipeIds])

  function addRelatedRecipe(id: number) {
    setRelatedRecipeIds((current) =>
      current.includes(id) ? current : [...current, id],
    )
    setRelatedSearch('')
  }

  function removeRelatedRecipe(id: number) {
    setRelatedRecipeIds((current) =>
      current.filter((relatedId) => relatedId !== id),
    )
  }

  function focusIngredientInput(index: number) {
    const inputToFocus = ingredientInputRefs.current[index]

    if (inputToFocus) {
      inputToFocus.focus()
      inputToFocus.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
      return
    }

    ingredientFocusIndexRef.current = index
  }

  function focusStepTextarea(index: number) {
    const textareaToFocus = stepTextareaRefs.current[index]

    if (textareaToFocus) {
      textareaToFocus.focus()
      textareaToFocus.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
      return
    }

    stepFocusIndexRef.current = index
  }

  function handleIngredientKeyDown(
    event: KeyboardEvent<HTMLInputElement>,
    index: number,
  ) {
    if (event.key !== 'Enter') return

    event.preventDefault()

    const nextIndex = index + 1

    if (nextIndex < ingredients.length) {
      focusIngredientInput(nextIndex)
      return
    }

    ingredientFocusIndexRef.current = nextIndex
    setIngredients((currentIngredients) => [...currentIngredients, ''])
  }

  function handleStepKeyDown(
    event: KeyboardEvent<HTMLTextAreaElement>,
    index: number,
  ) {
    if (event.key !== 'Enter') return

    if (event.shiftKey) {
      return
    }

    event.preventDefault()

    const nextIndex = index + 1

    if (nextIndex < steps.length) {
      focusStepTextarea(nextIndex)
      return
    }

    stepFocusIndexRef.current = nextIndex
    setSteps((currentSteps) => [...currentSteps, ''])
  }

  function isTagSelected(tagValue: string) {
    return selectedTags.some(
      (selectedTag) =>
        selectedTag.toLowerCase().trim() === tagValue.toLowerCase().trim(),
    )
  }

  function toggleTag(tagValue: string) {
    setSelectedTags((currentTags) => {
      const tagAlreadySelected = currentTags.some(
        (currentTag) =>
          currentTag.toLowerCase().trim() === tagValue.toLowerCase().trim(),
      )

      if (tagAlreadySelected) {
        return currentTags.filter(
          (currentTag) =>
            currentTag.toLowerCase().trim() !== tagValue.toLowerCase().trim(),
        )
      }

      return [...currentTags, tagValue]
    })
  }

  function updateIngredient(index: number, value: string) {
    setIngredients((currentIngredients) =>
      currentIngredients.map((ingredient, ingredientIndex) =>
        ingredientIndex === index ? value : ingredient,
      ),
    )
  }

  function addIngredient() {
    setIngredients((currentIngredients) => {
      ingredientFocusIndexRef.current = currentIngredients.length
      return [...currentIngredients, '']
    })
  }

  function removeIngredient(index: number) {
    setIngredients((currentIngredients) => {
      if (currentIngredients.length === 1) return currentIngredients

      return currentIngredients.filter(
        (_, ingredientIndex) => ingredientIndex !== index,
      )
    })
  }

  function updateStep(index: number, value: string) {
    setSteps((currentSteps) =>
      currentSteps.map((step, stepIndex) =>
        stepIndex === index ? value : step,
      ),
    )
  }

  function addStep() {
    setSteps((currentSteps) => {
      stepFocusIndexRef.current = currentSteps.length
      return [...currentSteps, '']
    })
  }

  function removeStep(index: number) {
    setSteps((currentSteps) => {
      if (currentSteps.length === 1) return currentSteps

      return currentSteps.filter((_, stepIndex) => stepIndex !== index)
    })
  }

  function cleanList(values: string[]) {
    return values
      .map((value) => value.trim())
      .filter((value) => value.length > 0)
  }

  // Sauvegarde automatique (débounce) du formulaire tant qu'on saisit.
  useEffect(() => {
    // Pendant l'envoi, rien : la recette enregistrée reviendrait dans le prochain formulaire.
    // Après un échec, `isSubmitting` retombe et la saisie est gardée de nouveau.
    if (!autosaveEnabled || isSubmitting) return

    const timeoutId = setTimeout(() => {
      saveRecipeDraftSnapshot({
        title,
        category,
        difficulty,
        prepTime,
        cookTime,
        servings,
        description,
        image,
        tags: selectedTags,
        ingredients,
        steps,
        relatedRecipeIds,
        status,
      })
    }, 600)

    return () => clearTimeout(timeoutId)
  }, [
    autosaveEnabled,
    isSubmitting,
    title,
    category,
    difficulty,
    prepTime,
    cookTime,
    servings,
    description,
    image,
    selectedTags,
    ingredients,
    steps,
    relatedRecipeIds,
    status,
  ])

  function handleDiscardAutosave() {
    clearRecipeDraftSnapshot()
    setRestoredNotice(false)
    setTitle('')
    setCategory(DEFAULT_RECIPE_CATEGORY)
    setDifficulty('Facile')
    setPrepTime('')
    setCookTime('')
    setServings('1')
    setDescription('')
    setImage('🍽️')
    setSelectedTags([])
    setIngredients([''])
    setSteps([''])
    setRelatedRecipeIds([])
    setStatus('draft')
    setImageFile(null)
    setTitleError('')
  }

  // Seulement pour une recette partagée : la version privée peut rester un brouillon.
  const warnings = useMemo(
    () =>
      status === 'draft'
        ? []
        : publishWarnings({
            // Seule la page publique met les photos en avant.
            hasPhoto: status === 'friends' || Boolean(imageFile || initialValues?.imageUrl),
            ingredients,
            steps,
            tags: selectedTags,
            minutes: wholeNumber(prepTime, 0) + wholeNumber(cookTime, 0),
            servings: wholeNumber(servings, 1),
          }),
    [status, imageFile, initialValues?.imageUrl, ingredients, steps, selectedTags, prepTime, cookTime, servings],
  )

  function collectValues(): RecipeFormValues {
    return {
      title: title.trim(),
      category,
      difficulty,
      prepTime: wholeNumber(prepTime, 0),
      cookTime: wholeNumber(cookTime, 0),
      servings: wholeNumber(servings, 1),
      description: description.trim(),
      image: image.trim() || '🍽️',
      tags: selectedTags,
      ingredients: cleanList(ingredients),
      steps: cleanList(steps),
      relatedRecipeIds,
      status,
      imageFile,
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    // `required` laisse passer un titre fait d'espaces.
    if (!title.trim()) {
      setTitleError('Donnez un titre à votre recette.')
      return
    }

    setTitleError('')
    await onSubmit(collectValues())
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-7">
      {errorMessage && <Alert tone="error">{errorMessage}</Alert>}

      {restoredNotice && (
        <div className="flex flex-col gap-2 rounded-2xl bg-honey-soft px-4 py-3 text-sm ring-1 ring-honey/40 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-semibold text-stone-700">
            ✎ On a récupéré votre saisie en cours, vous pouvez continuer.
          </p>

          <button
            type="button"
            onClick={handleDiscardAutosave}
            className="shrink-0 self-start rounded-full bg-card px-3 py-1.5 text-xs font-bold text-cacao ring-1 ring-bark transition hover:bg-linen sm:self-auto"
          >
            Repartir de zéro
          </button>
        </div>
      )}

      <div className="rounded-3xl bg-honey-soft/60 p-5 ring-1 ring-honey/30 sm:rounded-3xl sm:p-6">
        <p className="pop-eyebrow">
          Carnet familial
        </p>

        <h2 className="mt-2 text-stone-950 text-2xl">
          Informations principales
        </h2>

        <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600 sm:text-base sm:leading-7">
          Ajoutez les détails essentiels de la recette pour pouvoir la retrouver
          et la refaire.
        </p>
      </div>

      <div className={sectionClass}>
        <div className="mb-5 sm:mb-6">
          <p className="text-sm font-bold text-terracotta-deep sm:text-base">
            Base de la recette
          </p>

          <h3 className="mt-1 text-stone-950 text-xl">
            Nom, catégorie et difficulté
          </h3>
        </div>

        <div className="space-y-5">
          <div>
            <label className={labelClass}>Titre</label>

            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              placeholder="Exemple : Lasagnes maison"
              className={inputClass}
            />
          </div>

          <div>
            <p id="recipe-category-label" className={labelClass}>Catégorie principale</p>

            <div
              role="group"
              aria-labelledby="recipe-category-label"
              className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3"
            >
              {RECIPE_CATEGORIES.map((recipeCategory) => {
                const isChosen = recipeCategory.value === category
                return (
                  <button
                    key={recipeCategory.value}
                    type="button"
                    aria-pressed={isChosen}
                    onClick={() => setCategory(recipeCategory.value)}
                    className={`flex min-w-0 flex-col items-center gap-2 rounded-2xl p-2.5 text-center text-xs font-bold leading-tight text-espresso transition sm:flex-row sm:p-3 sm:text-left sm:text-sm ${
                      isChosen ? 'bg-terracotta-soft shadow-md' : 'bg-card ring-1 ring-stone-300 hover:bg-cream-100'
                    }`}
                  >
                    <img
                      src={recipeCategory.image}
                      alt=""
                      loading="lazy"
                      className="h-14 w-14 shrink-0 rounded-full"
                    />
                    <span className="min-w-0">{recipeCategory.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <p id="recipe-difficulty-label" className={labelClass}>Difficulté</p>

            <div role="group" aria-labelledby="recipe-difficulty-label" className="grid grid-cols-3 gap-2.5 sm:gap-3">
              {RECIPE_DIFFICULTIES.map((difficultyValue) => {
                const isChosen = difficultyValue === difficulty
                return (
                  <button
                    key={difficultyValue}
                    type="button"
                    aria-pressed={isChosen}
                    onClick={() => setDifficulty(difficultyValue)}
                    className={`rounded-full px-2 py-3 text-sm font-bold text-espresso transition sm:text-base ${
                      isChosen ? 'bg-terracotta shadow-md' : 'bg-card ring-1 ring-stone-300 hover:bg-cream-100'
                    }`}
                  >
                    {difficultyValue}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      <div className={sectionClass}>
        <div className="mb-5 sm:mb-6">
          <p className="text-sm font-bold text-terracotta-deep sm:text-base">
            Temps et portions
          </p>

          <h3 className="mt-1 text-stone-950 text-xl">
            Organisation en cuisine
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <PopSlider
            label="Préparation"
            value={sliderValueOf(prepTime)}
            min={0}
            max={180}
            step={1}
            curve={LONG_RANGE_CURVE}
            restingValue={15}
            format={formatMinutes}
            onChange={(value) => setPrepTime(String(value))}
            text={{ value: prepTime, onChange: setPrepTime, inputMode: 'numeric', placeholder: 'minutes' }}
          />

          <PopSlider
            label="Cuisson"
            value={sliderValueOf(cookTime)}
            min={0}
            max={240}
            step={1}
            curve={LONG_RANGE_CURVE}
            restingValue={20}
            format={(value) => (value === 0 ? 'Sans cuisson' : formatMinutes(value))}
            onChange={(value) => setCookTime(String(value))}
            text={{ value: cookTime, onChange: setCookTime, inputMode: 'numeric', placeholder: 'minutes' }}
          />

          <PopSlider
            label="Portions"
            value={sliderValueOf(servings)}
            min={1}
            max={12}
            step={1}
            ticks
            restingValue={4}
            format={(value) => `${value} pers.`}
            onChange={(value) => setServings(String(value))}
            text={{ value: servings, onChange: setServings, inputMode: 'numeric', placeholder: 'personnes' }}
          />
        </div>

        <p className="mt-3 text-xs font-semibold text-stone-500">
          Touchez une valeur pour la taper au clavier&nbsp;: 8 h de mijotage ou un buffet pour 30 personnes, par exemple.
        </p>

        <div className="mt-5 px-5 py-4 rounded-2xl border border-stone-200 bg-stone-50">
          <p className="text-sm font-bold text-stone-600">Temps total</p>

          <p className="mt-1 text-3xl font-black text-stone-950">
            {formatMinutes(totalTime)}
          </p>
        </div>
      </div>

      <div className={sectionClass}>
        <div className="mb-5 sm:mb-6">
          <p className="text-sm font-bold text-terracotta-deep sm:text-base">
            Image
          </p>

          <h3 className="mt-1 text-stone-950 text-xl">
            Photo et emoji de secours
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-[0.45fr_0.55fr]">
          <div>
            <label className={labelClass}>Emoji de secours</label>

            <EmojiPicker
              value={image}
              onChange={(emoji) => setImage(emoji)}
              placeholder="🍽️"
            />

            <p className="mt-2 text-sm leading-6 text-stone-500">
              Il s’affiche quand aucune photo n’est ajoutée.
            </p>
          </div>

          <div>
            <label className={labelClass}>Photo</label>

            <input
              type="file"
              aria-label="Photo de la recette"
              accept="image/*"
              onChange={(event) => {
                const selected = event.target.files?.[0] ?? null
                if (selected) {
                  setPendingFile(selected)
                }
                // Réinitialise pour permettre de re-choisir le même fichier.
                event.target.value = ''
              }}
              className={`${inputClass} file:mr-4 file:rounded-full file:border-0 file:bg-orange-100 file:px-4 file:py-2 file:text-sm file:font-bold file:text-orange-700`}
            />

            <p className="mt-2 text-sm leading-6 text-stone-500">
              Vous pourrez recadrer et redimensionner la photo avant
              l’enregistrement.
            </p>

            {initialValues?.imageUrl && !previewUrl && (
              <p className="mt-2 text-sm leading-6 text-stone-500">
                Vous pouvez laisser vide pour garder l’image actuelle.
              </p>
            )}
          </div>
        </div>

        {previewUrl && (
          <div className="mt-5">
            <img
              src={previewUrl}
              alt="Aperçu de la recette"
              className="h-44 w-full rounded-2xl object-cover ring-1 ring-bark sm:h-56"
            />

            {imageFile && (
              <button
                type="button"
                onClick={() => setPendingFile(imageFile)}
                className={`${smallButtonClass} mt-3`}
              >
                Recadrer la photo
              </button>
            )}
          </div>
        )}
      </div>

      {pendingFile && (
        <ImageCropper
          file={pendingFile}
          onCancel={() => setPendingFile(null)}
          onConfirm={(croppedFile) => {
            setImageFile(croppedFile)
            setPendingFile(null)
          }}
        />
      )}

      <div className={sectionClass}>
        <div className="mb-5 sm:mb-6">
          <p className="text-sm font-bold text-terracotta-deep sm:text-base">
            Présentation
          </p>

          <h3 className="mt-1 text-stone-950 text-xl">
            Petite description (facultatif)
          </h3>
        </div>

        <label className={labelClass}>Description</label>

        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={4}
          placeholder="Exemple : une recette simple, familiale, parfaite pour le dimanche soir..."
          className={inputClass}
        />
      </div>

      <div className={sectionClass}>
        <div className="mb-5 sm:mb-6">
          <p className="text-sm font-bold text-terracotta-deep sm:text-base">
            Classement
          </p>

          <h3 className="mt-1 text-stone-950 text-xl">
            Tags
          </h3>

          <p className="mt-2 text-sm leading-6 text-stone-600 sm:text-base sm:leading-7">
            Les tags permettent de retrouver rapidement une recette selon
            l’envie, le moment ou le type de plat.
          </p>
        </div>

        <div className="space-y-5 sm:space-y-6">
          {RECIPE_TAG_GROUPS.map((group) => (
            <div
              key={group.title}
              className="p-4 rounded-2xl border border-stone-200 bg-stone-50"
            >
              <p className="mb-3 font-black text-espresso">{group.title}</p>

              <div className="flex flex-wrap gap-2">
                {group.tags.map((tag) => {
                  const isSelected = isTagSelected(tag.value)

                  return (
                    <button
                      key={tag.value}
                      type="button"
                      onClick={() => toggleTag(tag.value)}
                      className={`rounded-full px-4 py-2.5 text-sm font-bold transition ${
                        isSelected
                          ? 'bg-terracotta text-espresso shadow-sm'
                          : 'bg-card text-cacao ring-1 ring-bark hover:bg-linen hover:text-terracotta-deep'
                      }`}
                    >
                      #{tag.label}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={sectionClass}>
        <div className="mb-5 sm:mb-6">
          <p className="text-sm font-bold text-terracotta-deep sm:text-base">
            Liste de courses
          </p>

          <h3 className="mt-1 text-stone-950 text-xl">
            Ingrédients
          </h3>

          <p className="mt-2 text-sm leading-6 text-stone-500">
            Appuyez sur Entrée pour passer à l’ingrédient suivant.
          </p>
        </div>

        <div className="space-y-3">
          {ingredients.map((ingredient, index) => (
            <div
              key={index}
              className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center rounded-2xl border border-stone-200 bg-stone-50"
            >
              <input
                ref={(element) => {
                  ingredientInputRefs.current[index] = element
                }}
                value={ingredient}
                onChange={(event) =>
                  updateIngredient(index, event.target.value)
                }
                onKeyDown={(event) => handleIngredientKeyDown(event, index)}
                placeholder={`Ingrédient ${index + 1}`}
                className={inputClass}
              />

              <button
                type="button"
                aria-label={`Supprimer l’ingrédient ${index + 1}`}
                onClick={() => removeIngredient(index)}
                disabled={ingredients.length === 1}
                className="pop-btn pop-btn-secondary w-full sm:w-auto"
              >
                Supprimer
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={addIngredient}
          className={`${smallButtonClass} mt-4 w-full rounded-2xl py-3 text-base`}
        >
          + Ajouter un ingrédient
        </button>
      </div>

      <div className={sectionClass}>
        <div className="mb-5 sm:mb-6">
          <p className="text-sm font-bold text-terracotta-deep sm:text-base">
            Préparation
          </p>

          <h3 className="mt-1 text-stone-950 text-xl">
            Étapes de la recette
          </h3>

          <p className="mt-2 text-sm leading-6 text-stone-500">
            Appuyez sur Entrée pour passer à l’étape suivante. Utilisez Maj +
            Entrée pour faire un retour à la ligne dans une étape.
          </p>
        </div>

        <div className="space-y-3">
          {steps.map((step, index) => (
            <div
              key={index}
              className="flex flex-col gap-3 p-3 sm:flex-row rounded-2xl border border-stone-200 bg-stone-50"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-terracotta font-black text-espresso">
                {index + 1}
              </div>

              <textarea
                ref={(element) => {
                  stepTextareaRefs.current[index] = element
                }}
                value={step}
                onChange={(event) => updateStep(index, event.target.value)}
                onKeyDown={(event) => handleStepKeyDown(event, index)}
                placeholder={`Étape ${index + 1}`}
                rows={3}
                className={inputClass}
              />

              <button
                type="button"
                aria-label={`Supprimer l’étape ${index + 1}`}
                onClick={() => removeStep(index)}
                disabled={steps.length === 1}
                className="pop-btn pop-btn-secondary w-full sm:w-auto"
              >
                Supprimer
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={addStep}
          className={`${smallButtonClass} mt-4 w-full rounded-2xl py-3 text-base`}
        >
          + Ajouter une étape
        </button>
      </div>

      {linkableRecipes.length > 0 && (
        <div className={sectionClass}>
          <p className="pop-eyebrow">
            Recettes liées
          </p>

          <h2 className="mt-2 text-stone-950 text-2xl">
            Relier des recettes-composants
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600 sm:text-base sm:leading-7">
            Pointez vers une autre recette utilisée ici (par exemple une pâte
            brisée maison). Les liens s'affichent sur la fiche de la recette.
          </p>

          {selectedRelatedRecipes.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {selectedRelatedRecipes.map((recipe) => (
                <span
                  key={recipe.id}
                  className="inline-flex items-center gap-2 rounded-full bg-terracotta-soft px-3 py-1.5 text-sm font-bold text-terracotta-deep"
                >
                  {recipe.title}
                  <button
                    type="button"
                    onClick={() => removeRelatedRecipe(recipe.id)}
                    aria-label={`Retirer le lien vers ${recipe.title}`}
                    className="flex h-5 w-5 items-center justify-center rounded-full bg-card text-xs font-black text-hazel transition hover:bg-card hover:text-danger-deep"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="relative mt-4">
            <input
              type="text"
              value={relatedSearch}
              onChange={(event) => setRelatedSearch(event.target.value)}
              aria-label="Rechercher une recette à lier"
              placeholder="Rechercher une recette à lier..."
              className={inputClass}
            />

            {relatedSearchResults.length > 0 && (
              <ul className="absolute z-30 mt-2 w-full overflow-hidden rounded-2xl bg-card shadow-lg">
                {relatedSearchResults.map((recipe) => (
                  <li key={recipe.id}>
                    <button
                      type="button"
                      onClick={() => addRelatedRecipe(recipe.id)}
                      className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-cacao transition hover:bg-cream-50"
                    >
                      <span>{recipe.image || '🍽️'}</span>
                      <span className="min-w-0 flex-1 truncate">
                        {recipe.title}
                      </span>
                      <span className="text-xs font-bold text-terracotta-deep">
                        + Lier
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <div className="z-20 space-y-2 print:static rounded-3xl shadow-sm bg-white p-5 md:p-6">
        <RecipePrivacyChoice value={status} onChange={setStatus} />

        {warnings.length > 0 && (
          <Alert tone="warning" className="mb-3">
            <p className="font-bold">À vérifier avant de partager</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 font-medium">
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
            <p className="mt-1 font-medium">Vous pouvez quand même enregistrer la recette.</p>
          </Alert>
        )}

        {titleError && <Alert tone="error">{titleError}</Alert>}
        {errorMessage && <Alert tone="error">{errorMessage}</Alert>}

        <button
          type="submit"
          disabled={isSubmitting}
          className="pop-btn pop-btn-primary pop-btn-lg w-full"
        >
          {isSubmitting ? 'Enregistrement...' : submitLabel}
        </button>
      </div>
    </form>
  )
}