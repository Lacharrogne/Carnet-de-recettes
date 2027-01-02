import { isListedFor, readStatus, statusColumns } from '../lib/recipeStatus'
import { getFriendIds } from './social'
import { isRowId } from '../lib/linkIds'
import { readAllRows } from '../lib/readAllRows'
import { wholeNumber } from '../lib/wholeNumber'
import { getStoredUser, supabase } from '../lib/supabase'
import type {
  RecipeCategory,
  Difficulty,
  Recipe,
  RecipeStatus,
} from '../types/recipe'

export type RecipeRow = {
  id: number
  user_id: string | null
  title: string
  category: string
  difficulty: string
  prep_time: number
  cook_time: number
  servings: number
  description: string
  image: string
  image_url: string | null
  tags: string[] | null
  ingredients: string[] | null
  // Optionnel : absent des requêtes de liste (chargé seulement au détail).
  steps?: string[] | null
  related_recipe_ids: number[] | null
  // Optionnel : absent tant que la migration `status` n'est pas lancée.
  status?: string | null
  shared_with_friends?: boolean | null
}

export function mapRecipe(row: RecipeRow): Recipe {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    category: row.category as RecipeCategory,
    difficulty: row.difficulty as Difficulty,
    prepTime: row.prep_time,
    cookTime: row.cook_time,
    servings: row.servings,
    description: row.description,
    image: row.image,
    imageUrl: row.image_url,
    tags: row.tags ?? [],
    ingredients: row.ingredients ?? [],
    steps: row.steps ?? [],
    relatedRecipeIds: row.related_recipe_ids ?? [],
    status: readStatus(row),
  }
}

// Colonnes utiles aux LISTES (catalogue, cartes, frigo, planning…). On exclut
// volontairement `steps` (champ le plus lourd) : seules les pages de DÉTAIL en
// ont besoin. mapRecipe() retombe sur [] si la colonne est absente.
export const RECIPE_LIST_COLUMNS =
  'id,user_id,title,category,difficulty,prep_time,cook_time,servings,description,image,image_url,tags,ingredients,related_recipe_ids,created_at'

export const RECIPE_LIST_COLUMNS_WITH_STATUS = `${RECIPE_LIST_COLUMNS},status,shared_with_friends`

type RecipePage = Parameters<typeof readAllRows<RecipeRow>>[0]

/** Toutes les recettes, ou l'erreur : l'appelant a un repli sans `status`. */
async function tryReadAll(readPage: RecipePage) {
  try {
    return { data: await readAllRows(readPage), error: null }
  } catch (error) {
    return { data: null, error }
  }
}

export async function getRecipes(): Promise<Recipe[]> {
  // Catalogue communautaire : on n'affiche que les recettes publiées.
  const { data, error } = await tryReadAll((from, to) => supabase
    .from('recipes')
    .select(RECIPE_LIST_COLUMNS_WITH_STATUS)
    .eq('status', 'published')
    .order('created_at', { ascending: false })
    .order('id')
    .range(from, to))

  if (error) {
    // Repli si la colonne `status` n'existe pas encore (migration non lancée) :
    // on renvoie toutes les recettes plutôt que de casser le catalogue.
    const fallback = await supabase
      .from('recipes')
      .select(RECIPE_LIST_COLUMNS)
      .order('created_at', { ascending: false })

    if (fallback.error) throw fallback.error

    return (fallback.data ?? []).map((row) => mapRecipe(row as RecipeRow))
  }

  return (data ?? []).map((row) => mapRecipe(row as RecipeRow))
}

/**
 * Ce que la personne peut cuisiner : les recettes partagées, celles que ses amis
 * lui réservent, plus les siennes, privées comprises. Sans compte, seulement les recettes partagées.
 */
export async function getRecipesWithMine(): Promise<Recipe[]> {
  const {
    data: { user },
  } = await getStoredUser()

  if (!user) return getRecipes()

  const [{ data, error }, friendIds] = await Promise.all([
    tryReadAll((from, to) => supabase
      .from('recipes')
      .select(RECIPE_LIST_COLUMNS_WITH_STATUS)
      .or(`status.eq.published,user_id.eq.${user.id},shared_with_friends.is.true`)
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, to)),
    // Sans la liste d'amis, le reste du carnet s'affiche quand même.
    getFriendIds(user.id).catch((reason) => {
      console.error(reason)
      return [] as string[]
    }),
  ])

  if (error) throw error

  // La base ouvre tout aux administrateurs : on ne garde que les vrais amis.
  return (data ?? [])
    .map((row) => mapRecipe(row as RecipeRow))
    .filter((recipe) => isListedFor(recipe, user.id, friendIds))
}

export async function getRecipeById(id: number): Promise<Recipe | null> {
  if (!isRowId(id)) return null

  const { data, error } = await supabase
    .from('recipes')
    .select('*')
    .eq('id', id)
    .limit(1)

  if (error) throw error

  const row = data?.[0]
  return row ? mapRecipe(row as RecipeRow) : null
}

/** Nombre d'étapes d'une recette ; `null` si elle est supprimée ou n'est plus accessible. Échoue sans réseau. */
export async function getStepCount(id: number): Promise<number | null> {
  if (!isRowId(id)) return null
  const { data, error } = await supabase.from('recipes').select('id,steps').eq('id', id).limit(1)
  if (error) throw error
  const row = data?.[0] as { steps: string[] | null } | undefined
  return row ? (row.steps?.length ?? 0) : null
}

export async function uploadRecipeImage(file: File): Promise<string> {
  const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const path = `public/${crypto.randomUUID()}.${extension}`

  const { error } = await supabase.storage
    .from('recipe-images')
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    })

  if (error) throw error

  const { data } = supabase.storage
    .from('recipe-images')
    .getPublicUrl(path)

  return data.publicUrl
}

function getStoragePathFromPublicUrl(url: string): string | null {
  try {
    const parsedUrl = new URL(url)
    const marker = '/storage/v1/object/public/recipe-images/'

    const index = parsedUrl.pathname.indexOf(marker)
    if (index === -1) return null

    const path = parsedUrl.pathname.slice(index + marker.length)
    return decodeURIComponent(path)
  } catch {
    return null
  }
}

/**
 * Efface une photo qui ne sert plus. Une recette dupliquée partage la photo de
 * l'originale : tant qu'une recette l'affiche encore, le fichier reste.
 * Le ménage ne doit jamais faire échouer l'action de la personne.
 */
export async function releaseRecipeImage(imageUrl: string | null): Promise<void> {
  if (!imageUrl) return
  const path = getStoragePathFromPublicUrl(imageUrl)
  if (!path) return

  try {
    const uses = await Promise.all(
      (['recipes', 'recipe_reviews'] as const).map((table) =>
        supabase.from(table).select('id').eq('image_url', imageUrl).limit(1),
      ),
    )

    // Dans le doute, on garde la photo.
    if (uses.some(({ data, error }) => error || !data || data.length > 0)) return

    const { error } = await supabase.storage.from('recipe-images').remove([path])
    if (error) throw error
  } catch (error) {
    console.warn('La photo inutilisée n’a pas pu être effacée.', error)
  }
}

export async function createRecipe(recipe: {
  title: string
  category: string
  difficulty: string
  prepTime: number
  cookTime: number
  servings: number
  description: string
  image: string
  imageUrl: string | null
  tags: string[]
  ingredients: string[]
  steps: string[]
  relatedRecipeIds: number[]
  status: RecipeStatus
}): Promise<Recipe> {
  const {
    data: { user },
    error: userError,
  } = await getStoredUser()

  if (userError) throw userError
  if (!user) throw new Error('Utilisateur non connecté')

  const { data, error } = await supabase
    .from('recipes')
    .insert([
      {
        user_id: user.id,
        title: recipe.title,
        category: recipe.category,
        difficulty: recipe.difficulty,
        prep_time: wholeNumber(recipe.prepTime, 0),
        cook_time: wholeNumber(recipe.cookTime, 0),
        servings: wholeNumber(recipe.servings, 1),
        description: recipe.description,
        image: recipe.image,
        image_url: recipe.imageUrl,
        tags: recipe.tags,
        ingredients: recipe.ingredients,
        steps: recipe.steps,
        related_recipe_ids: recipe.relatedRecipeIds,
        // Toujours écrit : la valeur par défaut de la base est « partagée ».
        ...statusColumns(recipe.status),
      },
    ])
    .select()
    .single()

  if (error) throw error

  return mapRecipe(data as RecipeRow)
}

/**
 * Duplique une recette (la sienne ou celle d'un autre). La copie appartient à
 * la personne et reste privée. Le titre reçoit le suffixe « (copie) ».
 */
export async function duplicateRecipe(source: Recipe): Promise<Recipe> {
  return createRecipe({
    title: `${source.title} (copie)`,
    category: source.category,
    difficulty: source.difficulty,
    prepTime: source.prepTime,
    cookTime: source.cookTime,
    servings: source.servings,
    description: source.description,
    image: source.image,
    imageUrl: source.imageUrl,
    tags: source.tags,
    ingredients: source.ingredients,
    steps: source.steps,
    relatedRecipeIds: source.relatedRecipeIds,
    status: 'draft',
  })
}

export async function updateRecipe(
  id: number,
  recipe: {
    title: string
    category: string
    difficulty: string
    prepTime: number
    cookTime: number
    servings: number
    description: string
    image: string
    imageUrl: string | null
    tags: string[]
    ingredients: string[]
    steps: string[]
    relatedRecipeIds: number[]
    status: RecipeStatus
  }
): Promise<Recipe> {
  const {
    data: { user },
    error: userError,
  } = await getStoredUser()

  if (userError) throw userError
  if (!user) throw new Error('Utilisateur non connecté')

  // On restreint la modification à la recette de l'utilisateur (défense en
  // profondeur, en complément des politiques RLS côté Supabase).
  const { data, error } = await supabase
    .from('recipes')
    .update({
      title: recipe.title,
      category: recipe.category,
      difficulty: recipe.difficulty,
      prep_time: wholeNumber(recipe.prepTime, 0),
      cook_time: wholeNumber(recipe.cookTime, 0),
      servings: wholeNumber(recipe.servings, 1),
      description: recipe.description,
      image: recipe.image,
      image_url: recipe.imageUrl,
      tags: recipe.tags,
      ingredients: recipe.ingredients,
      steps: recipe.steps,
      related_recipe_ids: recipe.relatedRecipeIds,
      ...statusColumns(recipe.status),
    })
    .eq('id', id)
    .eq('user_id', user.id)
    .select()
    .single()

  if (error) throw error

  return mapRecipe(data as RecipeRow)
}

/** Change seulement qui voit une recette de la personne. */
export async function setRecipeStatus(id: number, status: RecipeStatus): Promise<void> {
  const {
    data: { user },
  } = await getStoredUser()
  if (!user) throw new Error('Utilisateur non connecté')

  const { error } = await supabase
    .from('recipes')
    .update(statusColumns(status))
    .eq('id', id)
    .eq('user_id', user.id)
    .select('id')
    .single()

  if (error) throw error
}

export async function deleteRecipe(id: number): Promise<void> {
  const {
    data: { user },
    error: userError,
  } = await getStoredUser()

  if (userError) throw userError
  if (!user) throw new Error('Utilisateur non connecté')

  // Suppression limitée à sa propre recette (défense en profondeur + RLS).
  const { data, error } = await supabase
    .from('recipes')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)
    .select('image_url')

  if (error) throw error

  await releaseRecipeImage(data?.[0]?.image_url ?? null)
}

export async function getMyRecipes(): Promise<Recipe[]> {
  const {
    data: { user },
    error: userError,
  } = await getStoredUser()

  if (userError) throw userError
  if (!user) throw new Error('Utilisateur non connecté')

  // On récupère aussi les recettes privées de l'auteur (colonne `status`), avec repli
  // si la migration n'est pas encore lancée.
  const { data, error } = await tryReadAll((from, to) => supabase
    .from('recipes')
    .select(RECIPE_LIST_COLUMNS_WITH_STATUS)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .order('id')
    .range(from, to))

  if (error) {
    const fallback = await supabase
      .from('recipes')
      .select(RECIPE_LIST_COLUMNS)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (fallback.error) throw fallback.error

    return (fallback.data ?? []).map((row) => mapRecipe(row as RecipeRow))
  }

  return (data ?? []).map((row) => mapRecipe(row as RecipeRow))
}