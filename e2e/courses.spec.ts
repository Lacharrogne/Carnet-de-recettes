import type { Page } from '@playwright/test'

import { expect, expectPageOk, setOffline, test, waitForOfflineCopy, USER_ID } from './fakeAccount'

test.beforeEach(({ account }) => {
  account.tables = {
    recipes: [
      {
        id: 7,
        user_id: USER_ID,
        title: 'Risotto aux champignons',
        category: 'Plat',
        difficulty: 'Facile',
        prep_time: 10,
        cook_time: 25,
        servings: 4,
        description: 'Crémeux',
        image: '🍲',
        image_url: null,
        tags: [],
        ingredients: ['300 g riz', '200 g champignons'],
        steps: ['Faire revenir.', 'Servir.'],
        related_recipe_ids: [],
        status: 'published',
        created_at: new Date().toISOString(),
      },
    ],
    shopping_list_items: [],
  }
})

async function addItem(page: Page, text: string) {
  await page.getByLabel('Ajouter un article à la liste').fill(text)
  await page.getByRole('button', { name: 'Ajouter à la liste' }).click()
}
const tick = (page: Page, name: RegExp) => page.getByRole('button', { name })

test('un article ajouté puis coché le reste après rechargement', async ({ page, account }) => {
  await page.goto('/shopping-list')
  await addItem(page, 'lait')
  await tick(page, /^Cocher .*lait/i).click()
  await expect.poll(() => account.rows('shopping_list_items')[0]?.checked).toBe(true)
  await page.reload()
  await expect(page.getByText(/^lait$/i).first()).toBeVisible()
  await expect(tick(page, /^Cocher .*lait/i)).toHaveCount(0)
})

test('au magasin sans réseau : ajouter et cocher, envoyé au retour', async ({
  page,
  account,
}) => {
  await page.goto('/shopping-list')
  await addItem(page, 'pain')
  await expect.poll(() => account.rows('shopping_list_items').length).toBe(1)

  await waitForOfflineCopy(page, 'ShoppingListPage')
  await setOffline(page, account, true)
  await tick(page, /^Cocher .*pain/i).click()
  await addItem(page, 'fromage')
  await expect(tick(page, /^Cocher .*fromage/i)).toBeVisible()
  // Carnet rouvert, toujours sans réseau.
  await page.reload()
  await expect(tick(page, /^Cocher .*fromage/i)).toBeVisible()
  await expect(tick(page, /^Cocher .*pain/i)).toHaveCount(0)
  expect(account.rows('shopping_list_items')).toHaveLength(1)

  await setOffline(page, account, false)
  await expect
    .poll(
      () => account.rows('shopping_list_items').map((row) => `${row.text} ${row.checked}`).sort(),
      { timeout: 20_000 },
    )
    .toEqual(['fromage false', 'pain true'])
})

test('les ingrédients d’une recette vont dans la liste de courses', async ({ page, account }) => {
  await page.goto('/recipes/7')
  await page.getByRole('button', { name: /^Ajouter 300 g riz à la liste de courses/ }).click()
  await expect.poll(() => account.rows('shopping_list_items').length).toBe(1)
  await page.goto('/shopping-list')
  await expect(tick(page, /^Cocher .*riz/i)).toBeVisible()
})

test('un onglet resté ouvert après une mise en ligne récupère la page', async ({ page, account }) => {
  let missing = 0
  // Sur le contexte : le service worker charge aussi des fichiers.
  await page.context().route('**/assets/ProfilePage-*.js', (route) => {
    missing += 1
    return missing === 1 ? route.fulfill({ status: 404, body: '' }) : route.fallback()
  })
  await expectPageOk(page, '/profile')
  await expect(page.getByText('petit accroc')).toHaveCount(0)
  await expect.poll(() => missing).toBeGreaterThan(1)
  await expect(page.locator('h1').filter({ visible: true }).first()).toBeVisible()
  expect(account.rows('client_errors')).toEqual([])
})

test('les pages s’ouvrent sans erreur sur un téléphone', async ({ page }) => {
  for (const path of ['/', '/recipes', '/recipes/7', '/shopping-list', '/planning', '/frigo', '/favorites', '/my-recipes', '/add-recipe', '/collections', '/profile', '/tools']) {
    await expectPageOk(page, path)
  }
})
