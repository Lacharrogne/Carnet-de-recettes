import { getFavoriteRecipeIds } from '../services/favorites'
import { getRecipeById } from '../services/recipes'
import { mipopFiles } from './mipops'
import { isNetworkDown } from './networkState'
import { readStoredUser } from './supabase'
import { getSavedPlanner } from './weeklyPlanner'

/**
 * Prépare l'ouverture sans réseau : les pages utiles en cuisine et au magasin,
 * puis le détail et la photo des recettes prévues au planning et des favoris.
 */
const PAGES = [
  () => import('../pages/HomePage'),
  () => import('../pages/RecipesPage'),
  () => import('../pages/RecipeDetailsPage'),
  () => import('../pages/ShoppingListPage'),
  () => import('../pages/MealPlannerPage'),
  () => import('../pages/FavoritesPage'),
  () => import('../pages/MyRecipesPage'),
  () => import('../pages/CollectionsPage'),
  () => import('../pages/CollectionDetailPage'),
  () => import('../pages/FridgePage'),
  () => import('../pages/ToolsPage'),
  () => import('../pages/ProfilePage'),
]
const KEPT_FILES = /\/assets\/|\.(woff2|webp|png|svg)$/
const MAX_RECIPES = 30
const DONE_KEY = 'cr-offline-recipes'

async function keepPages() {
  for (const page of PAGES) await page()
  // Les fichiers chargés avant que le service worker prenne la main n'y sont pas encore.
  const files = new Set(
    performance
      .getEntriesByType('resource')
      .map((entry) => entry.name)
      .filter((url) => url.startsWith(window.location.origin) && KEPT_FILES.test(url)),
  )
  // Écrans vides : leurs dessins ne sont pas encore passés à l'écran.
  for (const file of mipopFiles()) files.add(new URL(file, window.location.origin).href)
  for (const url of files) if (!(await caches.match(url))) await fetch(url)
}

async function keepRecipes() {
  const planned = Object.values(getSavedPlanner()).flatMap((day) => Object.values(day).map(Number))
  const favorites = await getFavoriteRecipeIds()
  const ids = [...new Set([...planned, ...favorites])].filter((id) => id > 0).slice(0, MAX_RECIPES)
  // Une fois par jour, sauf si le planning ou les favoris ont changé.
  const signature = `${new Date().toDateString()}:${ids.join(',')}`
  if (localStorage.getItem(DONE_KEY) === signature) return
  for (const id of ids) {
    const recipe = await getRecipeById(id)
    if (recipe?.imageUrl) new Image().src = recipe.imageUrl
  }
  localStorage.setItem(DONE_KEY, signature)
}

export async function prepareOffline(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || isNetworkDown()) return
  try {
    await navigator.serviceWorker.ready
    await keepPages()
    if (readStoredUser()) await keepRecipes()
  } catch {
    // Réseau coupé en route : on recommencera à la prochaine ouverture.
  }
}
