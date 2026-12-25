import { getCurrentUserId } from './currentUser'
import { isTapWater } from '../lib/foodWords'
import { currentListOwner, getSharing, refreshSharing } from '../lib/shoppingShares'
import { supabase } from '../lib/supabase'

export type ShoppingListItem = {
  id: number
  userId: string
  recipeId: number | null
  text: string
  checked: boolean
  createdAt: string
}

type ShoppingListItemRow = {
  id: number
  user_id: string
  recipe_id: number | null
  text: string
  checked: boolean
  created_at: string
}

type AddRecipeIngredientsOptions = {
  allowDuplicates?: boolean
}

function mapShoppingListItem(row: ShoppingListItemRow): ShoppingListItem {
  return {
    id: row.id,
    userId: row.user_id,
    recipeId: row.recipe_id,
    text: row.text,
    checked: row.checked,
    createdAt: row.created_at,
  }
}

function normalizeText(value: string) {
  return value.trim().toLowerCase()
}

/** La liste utilisée par cette personne : la sienne, ou celle qu'elle a rejointe. */
export async function fetchShoppingItems(userId: string): Promise<ShoppingListItem[]> {
  await refreshSharing(userId)

  const { data, error } = await supabase
    .from('shopping_list_items')
    .select('*')
    .eq('user_id', currentListOwner(userId))

  if (error) {
    throw error
  }

  return (data ?? []).map((row) =>
    mapShoppingListItem(row as ShoppingListItemRow),
  )
}

/**
 * Envoie les changements de la liste. Un identifiant négatif est un article
 * ajouté ici, que la base ne connaît pas encore : on rend la ligne créée.
 */
export async function sendShoppingChanges(
  changed: ShoppingListItem[],
  removedIds: number[],
  userId: string,
): Promise<Record<string, ShoppingListItem>> {
  const ownerId = currentListOwner(userId)
  const created: Record<string, ShoppingListItem> = {}
  const added = changed.filter((item) => item.id < 0)

  if (added.length > 0) {
    // La réponse d'un premier envoi a pu se perdre : l'heure exacte de l'ajout
    // dit si l'article est déjà là, pour ne pas le créer deux fois.
    const { data: existing, error: readError } = await supabase
      .from('shopping_list_items')
      .select('*')
      // La liste a pu être rejointe ou quittée depuis ce premier envoi.
      .in('user_id', [userId, ownerId])
      .in('created_at', added.map((item) => item.createdAt))
    if (readError) throw readError
    const known = (existing ?? []).map((row) => mapShoppingListItem(row as ShoppingListItemRow))

    for (const item of added) {
      const found = known.find(
        (row) => row.text === item.text && Date.parse(row.createdAt) === Date.parse(item.createdAt),
      )
      if (found) {
        created[item.id] = { ...found, checked: item.checked }
        if (found.checked !== item.checked) changed = [...changed, created[item.id]]
        continue
      }
      const { data, error } = await supabase
        .from('shopping_list_items')
        .insert({
          // La base range l'article dans la liste commune s'il y en a une.
          user_id: userId,
          text: item.text,
          checked: item.checked,
          created_at: item.createdAt,
        })
        .select()
        .single()
      if (error) throw error
      created[item.id] = mapShoppingListItem(data as ShoppingListItemRow)
    }
  }

  for (const checked of [true, false]) {
    const ids = changed.filter((item) => item.id > 0 && item.checked === checked).map((item) => item.id)
    if (ids.length === 0) continue
    const { error } = await supabase
      .from('shopping_list_items')
      .update({ checked })
      .eq('user_id', ownerId)
      .in('id', ids)
    if (error) throw error
  }

  const knownIds = removedIds.filter((id) => id > 0)
  if (knownIds.length > 0) {
    const { error } = await supabase
      .from('shopping_list_items')
      .delete()
      .eq('user_id', ownerId)
      .in('id', knownIds)
    if (error) throw error
  }

  return created
}

export async function addRecipeIngredientsToShoppingList(
  recipeId: number,
  ingredients: string[],
  options: AddRecipeIngredientsOptions = {},
) {
  const userId = await getCurrentUserId()
  const allowDuplicates = options.allowDuplicates ?? false

  const cleanedIngredients = ingredients
    .map((ingredient) => ingredient.trim())
    // L'eau du robinet ne s'achète pas.
    .filter((ingredient) => ingredient.length > 0 && !isTapWater(ingredient))

  if (cleanedIngredients.length === 0) {
    return []
  }

  let ingredientsToAdd = cleanedIngredients

  if (!allowDuplicates) {
    const { data: existingItems, error: existingItemsError } = await supabase
      .from('shopping_list_items')
      .select('*')
      .eq('user_id', currentListOwner(userId))
      .eq('recipe_id', recipeId)

    if (existingItemsError) {
      throw existingItemsError
    }

    const existingTexts = new Set(
      (existingItems ?? []).map((item) =>
        normalizeText((item as ShoppingListItemRow).text),
      ),
    )

    ingredientsToAdd = cleanedIngredients.filter((ingredient) => {
      const normalizedIngredient = normalizeText(ingredient)

      if (existingTexts.has(normalizedIngredient)) {
        return false
      }

      existingTexts.add(normalizedIngredient)
      return true
    })
  }

  if (ingredientsToAdd.length === 0) {
    return []
  }

  const rows = ingredientsToAdd.map((ingredient) => ({
    user_id: userId,
    recipe_id: recipeId,
    text: ingredient,
    checked: false,
  }))

  const { data, error } = await supabase
    .from('shopping_list_items')
    .insert(rows)
    .select()

  if (error) {
    throw error
  }

  return (data ?? []).map((row) =>
    mapShoppingListItem(row as ShoppingListItemRow),
  )
}

/** Enlève de la liste les ingrédients d'une recette retirée du planning. */
export async function deleteRecipeIngredientsFromShoppingList(recipeId: number) {
  const userId = await getCurrentUserId()

  const ownItems = supabase
    .from('shopping_list_items')
    .delete()
    .eq('user_id', currentListOwner(userId))
    .eq('recipe_id', recipeId)

  // Liste partagée : l'autre personne a pu prévoir la même recette.
  const isShared = getSharing().shares.length > 0
  const { error } = await (isShared ? ownItems.eq('added_by', userId) : ownItems)

  if (error) {
    throw error
  }
}
