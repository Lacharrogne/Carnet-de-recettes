import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'

import { expect, test, USER_ID } from './fakeAccount'

const SITE = 'Carnet de recettes'
const OTHER = '33333333-3333-4333-8333-333333333333'
const LIST = '44444444-4444-4444-8444-444444444444'
/** Adresse, titre attendu, route d'`App.tsx`. */
const TITLES: [path: string, title: string, route: string][] = [
  ['/', 'Accueil', '/'],
  ['/recipes', 'Toutes les recettes', '/recipes'],
  ['/recipes/7', 'Risotto aux champignons', '/recipes/:id'],
  ['/recipes/8', 'Tarte aux noix', '/recipes/:id'],
  ['/tools', 'Outils', '/tools'],
  ['/recipes/7/edit', 'Modifier «\u00a0Risotto aux champignons\u00a0»', '/recipes/:id/edit'],
  ['/recipes/999', 'Recette', '/recipes/:id'],
  ['/frigo', 'Mon frigo', '/frigo'],
  ['/shopping-list', 'Liste de courses', '/shopping-list'],
  [`/users/${OTHER}`, 'Profil public', '/users/:userId'],
  ['/admin', 'Administration', '/admin'],
  ['/ideas', 'Boîte à idées', '/ideas'],
  ['/avis', 'Votre avis', '/avis'],
  ['/profile', 'Mon profil', '/profile'],
  ['/add-recipe', 'Ajouter une recette', '/add-recipe'],
  ['/my-recipes', 'Mes recettes', '/my-recipes'],
  ['/favorites', 'Mes favoris', '/favorites'],
  ['/planning', 'Planning des repas', '/planning'],
  ['/collections', 'Mes collections', '/collections'],
  [`/collections/${LIST}`, 'Repas de fête', '/collections/:id'],
  ['/social', 'Découvrir', '/social'],
  ['/nulle-part', 'Page introuvable', '*'],
]
/** Testées à part : la connexion, et l'abonnement qui ouvre le Hub de la vitrine. */
const REDIRECTS = ['/auth', '/premium']

test.beforeEach(({ account }) => {
  const recipe = {
    user_id: USER_ID, description: '', category: 'Salé', prep_time: 10, cook_time: 20, servings: 4, difficulty: 'Facile',
    ingredients: ['300 g de riz'], steps: ['Cuire le riz.'], tags: [], image_url: null, status: 'published', created_at: '2026-01-01T10:00:00Z',
  }
  account.tables.recipes = [
    { ...recipe, id: 7, title: 'Risotto aux champignons' },
    { ...recipe, id: 8, title: 'Tarte aux noix' },
  ]
  account.tables.profiles = [
    { user_id: USER_ID, username: 'Alex', bio: null, avatar_url: null, role: 'admin' },
    { user_id: OTHER, username: 'Camille', bio: null, avatar_url: null, role: 'user' },
  ]
  account.tables.recipe_collections = [{ id: LIST, user_id: USER_ID, name: 'Repas de fête', created_at: '2026-01-01T10:00:00Z' }]
  account.tables.recipe_collection_items = []
})

const expectTitle = (page: Page, title: string) => expect(page, title).toHaveTitle(`${title} · ${SITE}`)

/** Ouvre une adresse sans recharger la page, comme un lien du carnet. */
const follow = (page: Page, path: string) =>
  page.evaluate((to) => {
    window.history.pushState(null, '', to)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, path)

test('chaque page a son titre : lien direct, changement de page, retour arrière', async ({ page }) => {
  test.setTimeout(120_000)
  // Une page ajoutée à `App.tsx` doit l'être ici aussi.
  const routes = [...readFileSync('src/App.tsx', 'utf8').matchAll(/path="([^"]+)"/g)].map((match) => match[1])
  const visited = TITLES.map(([, , route]) => route)
  expect(routes.filter((route) => route !== '*' && !visited.includes(route) && !REDIRECTS.includes(route))).toEqual([])

  for (const [path, title] of TITLES) {
    await page.goto(path)
    await expectTitle(page, title)
  }
  // Sans rechargement : aucun titre ne doit rester de la page d'avant.
  for (const [path, title] of TITLES) {
    await follow(page, path)
    await expectTitle(page, title)
  }
  for (const [path, title] of TITLES.slice(0, -1).reverse()) {
    await page.goBack()
    await expect(page).toHaveURL(path)
    await expectTitle(page, title)
  }
})

test('sans compte, l’onglet dit « Connexion » ou « Créer un compte »', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.clear())
  await page.goto('/auth')
  await expectTitle(page, 'Connexion')
  await page.goto('/auth?inscription')
  await expectTitle(page, 'Créer un compte')
  await page.goto('/planning')
  await expectTitle(page, 'Planning des repas')
})

test('la page Abonnement a son titre avant d’ouvrir le Hub', async ({ page }) => {
  await page.route('https://lescarnets.app/**', (route) => route.abort())
  await page.goto('/premium')
  await expectTitle(page, 'Abonnement')
})
