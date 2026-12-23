import { onReturn } from './onReturn'
import { createOfflineList } from './offlineList'
import { isNetworkDown } from './networkState'
import { readStoredUser, supabase } from './supabase'
import {
  fetchShoppingItems,
  sendShoppingChanges,
  type ShoppingListItem,
} from '../services/shoppingList'

/**
 * Liste de courses utilisable au magasin sans réseau : l'écran change tout de
 * suite, l'envoi vers le compte suit. Module initialisé au chargement (importé
 * par `main.tsx`), pour que l'envoi parte même depuis une autre page.
 */
export const shoppingList = createOfflineList<ShoppingListItem>({
  name: 'shopping',
  load: fetchShoppingItems,
  send: sendShoppingChanges,
  compare: (a, b) =>
    Number(a.checked) - Number(b.checked) || b.createdAt.localeCompare(a.createdAt),
})

const RETRY_MS = 45_000
let openedFor: string | null = null

function openFor(userId: string | null) {
  if (userId === openedFor) return
  openedFor = userId
  if (userId) {
    shoppingList.open(userId)
    refreshShopping()
  } else {
    shoppingList.close()
  }
}

/** Envoie ce qui attend et relit la liste ; sans réseau, on garde la copie. */
export function refreshShopping(): Promise<boolean> {
  if (!openedFor) return Promise.resolve(false)
  return shoppingList.refresh().then(
    () => true,
    () => false,
  )
}

/** Nouvel article, avec un identifiant provisoire jusqu'à son envoi. */
export function newShoppingItem(text: string, userId: string): ShoppingListItem {
  const provisionalId = -(Date.now() * 1000 + Math.floor(Math.random() * 1000))
  return {
    id: provisionalId,
    userId,
    recipeId: null,
    text: text.trim(),
    checked: false,
    createdAt: new Date().toISOString(),
  }
}

if (typeof window !== 'undefined') {
  openFor(readStoredUser()?.id ?? null)
  supabase.auth.onAuthStateChange((event, session) => {
    openFor(session?.user?.id ?? (event === 'SIGNED_OUT' ? null : (readStoredUser()?.id ?? null)))
  })
  onReturn(() => void refreshShopping())
  window.addEventListener('online', () => void refreshShopping())
  // L'événement « online » manque souvent sur un réseau faible.
  window.setInterval(() => {
    const isUseful = isNetworkDown() || shoppingList.status().waiting > 0
    if (isUseful && navigator.onLine && document.visibilityState === 'visible') void refreshShopping()
  }, RETRY_MS)
}
