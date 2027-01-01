import { onReturn } from './onReturn'
import { createOfflineList } from './offlineList'
import { isNetworkDown } from './networkState'
import { getSharing, openSharing } from './shoppingShares'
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
const SHARED_REFRESH_MS = 8_000
let openedFor: string | null = null

function openFor(userId: string | null) {
  if (userId === openedFor) return
  openedFor = userId
  openSharing(userId)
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

/** Liste partagée à l'écran : relue souvent, pour voir ce que l'autre coche au magasin. */
export function followSharedList(): () => void {
  const timer = window.setInterval(() => {
    const isUseful = getSharing().shares.length > 0 && navigator.onLine && !isNetworkDown()
    if (isUseful && document.visibilityState === 'visible') void refreshShopping()
  }, SHARED_REFRESH_MS)
  return () => window.clearInterval(timer)
}

// Plusieurs articles peuvent naître dans la même milliseconde.
let provisionalCount = Math.floor(Math.random() * 1000)

/** Nouvel article, avec un identifiant provisoire jusqu'à son envoi. */
export function newShoppingItem(text: string, userId: string): ShoppingListItem {
  const provisionalId = -(Date.now() * 1000 + (provisionalCount++ % 1000))
  return {
    id: provisionalId,
    userId,
    recipeId: null,
    text: text.trim(),
    checked: false,
    createdAt: new Date().toISOString(),
  }
}

/**
 * Article retiré puis remis : la base ne connaît plus l'ancien, c'est une
 * nouvelle ligne. L'heure change de quelques millisecondes, sinon l'envoi la
 * prendrait pour celle qui est en train d'être effacée.
 */
export function restoreShoppingItem(item: ShoppingListItem, index: number): ShoppingListItem {
  return {
    ...newShoppingItem(item.text, item.userId),
    recipeId: item.recipeId,
    checked: item.checked,
    createdAt: new Date(Date.parse(item.createdAt) + 1 + index).toISOString(),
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
