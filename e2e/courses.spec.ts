import type { Page } from '@playwright/test'

import { expect, expectKeyboardDialog, expectPageOk, setOffline, test, waitForOfflineCopy, USER_ID } from './fakeAccount'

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
  // Pas encore pris : un rond vide, sans coche.
  await expect(tick(page, /^Cocher .*lait/i)).toHaveText('')
  await expect(page.getByText('ligne', { exact: true })).toBeVisible()
  await expect(page.getByText('rayon', { exact: true }).first()).toBeVisible()
  await tick(page, /^Cocher .*lait/i).click()
  await expect.poll(() => account.rows('shopping_list_items')[0]?.checked).toBe(true)
  await page.reload()
  await expect(page.getByText(/^lait$/i).first()).toBeVisible()
  await expect(tick(page, /^Cocher .*lait/i)).toHaveCount(0)
})

test('un article se retire sans question, et « Annuler » le remet comme avant', async ({ page, account }) => {
  const row = (id: number, text: string, more = {}) => ({
    id, user_id: USER_ID, recipe_id: null, text, checked: false, created_at: '2026-12-20T10:00:00.000Z', ...more,
  })
  // Une recette ajoute ses lignes à la même heure : les deux œufs doivent revenir tous les deux.
  account.tables.shopping_list_items = [row(1, '1 œuf', { recipe_id: 7 }), row(2, '1 œuf', { recipe_id: 7 }), row(3, 'pain', { checked: true })]
  const list = () => account.rows('shopping_list_items').map((item) => `${item.text} ${item.recipe_id} ${item.checked}`).sort()
  const before = ['1 œuf 7 false', '1 œuf 7 false', 'pain null true']

  await page.goto('/shopping-list')
  await tick(page, /^Retirer 2 œufs/).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Article retiré')).toBeVisible()
  await expect.poll(list).toEqual(['pain null true'])
  await page.getByRole('button', { name: 'Annuler' }).click()
  await expect(tick(page, /^Cocher 2 œufs/)).toBeVisible()
  await expect.poll(list).toEqual(before)

  // Annulé avant que le retrait soit parti, puis changement de page.
  await tick(page, /^Retirer pain/i).click()
  await page.getByRole('button', { name: 'Annuler' }).click()
  await expect.poll(list).toEqual(before)
  await page.reload()
  await expect(tick(page, /^Remettre pain$/i)).toBeVisible()

  // Vider toute la liste demande toujours.
  await page.getByRole('button', { name: 'Vider la liste' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Annuler' }).click()
  expect(list()).toEqual(before)
})

test('ce qu’une recette demande est arrondi à l’achat, sans changer la ligne enregistrée', async ({ page, account }) => {
  const row = (id: number, text: string, recipe_id: number | null) => ({
    id, user_id: USER_ID, recipe_id, text, checked: false, created_at: '2026-12-20T10:00:00.000Z',
  })
  account.tables.shopping_list_items = [row(1, '0,5 oignon', 7), row(2, '133 g de farine', 7), row(3, '0,5 pastèque', null)]
  await page.goto('/shopping-list')
  await tick(page, /^Cocher 1 oignon \(il en faut 1\/2\)/).click()
  await expect(tick(page, /^Cocher 140.g de farine/)).toBeVisible()
  await expect(tick(page, /^Cocher 1\/2 pastèque/)).toBeVisible()
  await expect.poll(() => account.rows('shopping_list_items').map((item) => `${item.text} ${item.checked}`)).toEqual([
    '0,5 oignon true', '133 g de farine false', '0,5 pastèque false',
  ])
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

test('chaque écran vide montre son Mipop, même sans réseau', async ({ page, account }) => {
  account.tables.recipes = []
  const mipop = (file: string) => page.locator(`img[src="/mipops/recettes/${file}.svg"]`)
  const isDrawn = (file: string) => mipop(file).evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)

  await page.goto('/my-recipes')
  await expect(page.getByRole('heading', { name: 'Votre carnet attend sa première recette' })).toBeVisible()
  await expect(mipop('chef-surprise')).toBeVisible()
  await page.goto('/shopping-list')
  await expect(page.getByRole('heading', { name: 'Rien à acheter pour l’instant' })).toBeVisible()
  await expect(page.locator('.mipop')).toHaveCount(1)

  // Le planning n'a pas encore été ouvert : son dessin a été gardé d'avance.
  await waitForOfflineCopy(page, 'ShoppingListPage')
  await expect
    .poll(() => page.evaluate(async () => Boolean(await caches.match('/mipops/recettes/bip-idee.svg'))), { timeout: 20_000 })
    .toBe(true)
  await setOffline(page, account, true)
  await page.goto('/planning')
  await mipop('bip-idee').scrollIntoViewIfNeeded()
  await expect.poll(() => isDrawn('bip-idee')).toBe(true)
  await setOffline(page, account, false)
})

test('Miam accompagne la liste finie, les favoris vides et le frigo sans résultat', async ({ page }) => {
  const mipop = (pose: string) => page.locator(`img[src="/mipops/recettes/miam-${pose}.svg"]`)
  await page.goto('/shopping-list')
  await addItem(page, 'lait')
  await expect(tick(page, /^Cocher .*lait/i)).toBeVisible()
  await expect(page.locator('.mipop')).toHaveCount(0)
  await tick(page, /^Cocher .*lait/i).click()
  await expect(page.getByText('Tout est dans le panier.')).toBeVisible()
  await expect(mipop('joie')).toBeVisible()

  await page.goto('/favorites')
  await expect(page.getByRole('heading', { name: 'Gardez ici les recettes qui vous font envie' })).toBeVisible()
  await expect(mipop('base')).toBeVisible()

  await page.goto('/frigo')
  await page.getByLabel('Ingrédients présents dans votre frigo').fill('ananas')
  await expect(page.getByRole('heading', { name: 'Aucune recette avec ces ingrédients' })).toBeVisible()
  await expect(mipop('oups')).toBeVisible()
  await expect(page.locator('.mipop')).toHaveCount(1)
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

test('les filtres des recettes répondent, et restent au retour d’une fiche', async ({ page, account }) => {
  const [risotto] = account.rows('recipes')
  account.rows('recipes').push(
    { ...risotto, id: 8, title: 'Gâteau aux noix', category: 'Sucré', prep_time: 0, cook_time: 0, ingredients: ['150 g de farine', '3 œufs'] },
    { ...risotto, id: 9, title: 'Tourte', cook_time: 60, ingredients: ['400 g de poulet', '25 cl de crème fraîche', 'bouillon de volaille'] },
  )
  const titles = page.locator('article h3')
  await page.goto('/recipes')
  const search = page.getByLabel('Rechercher une recette')

  // Un tri seul montre déjà des recettes.
  await page.getByLabel('Trier les recettes').selectOption('time')
  await expect(titles).toHaveText(['Risotto aux champignons', 'Tourte', 'Gâteau aux noix'])

  await search.fill('creme FRAICHE')
  await expect(titles).toHaveText(['Tourte'])
  await titles.first().click()
  await expect(page.locator('h1').first()).toHaveText('Tourte')
  await page.goBack()
  await expect(search).toHaveValue('creme FRAICHE')
  await expect(titles).toHaveText(['Tourte'])

  // « ail » n'est pas dans « volaille ».
  await search.fill('ail')
  await expect(titles).toHaveCount(0)
  await search.fill('')
  await page.getByRole('button', { name: 'Végétarien', exact: true }).click()
  await expect(titles).toHaveText(['Risotto aux champignons', 'Gâteau aux noix'])
  await page.getByLabel('Filtrer par temps maximum').selectOption('45')
  await expect(titles).toHaveText(['Risotto aux champignons'])
})

test('la photo partagée avec une copie reste tant qu’une recette l’affiche', async ({ page, account }) => {
  const [recipe] = account.rows('recipes')
  const image_url = 'https://demo.supabase.co/storage/v1/object/public/recipe-images/public/plat.jpg'
  account.tables.recipes = [
    { ...recipe, image_url },
    { ...recipe, id: 8, title: 'Risotto (copie)', image_url },
  ]
  const erased: string[] = []
  await page.route('**/storage/v1/object/recipe-images', (route) => {
    if (route.request().method() === 'DELETE') erased.push(route.request().postData() ?? '')
    return route.fulfill({ json: [], headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } })
  })
  const remove = async (id: number) => {
    await page.goto(`/recipes/${id}`)
    await page.getByRole('button', { name: /Supprimer/ }).first().click()
    await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click()
    await expect(page).toHaveURL(/\/recipes$/)
  }

  await remove(8)
  expect(account.rows('recipes')).toHaveLength(1)
  expect(erased).toHaveLength(0)

  await remove(7)
  await expect.poll(() => erased.length).toBe(1)
  expect(erased[0]).toContain('public/plat.jpg')
})

test('le profil s’enregistre même sans bio', async ({ page, account }) => {
  account.tables.profiles = [{ user_id: USER_ID, username: 'Alex', bio: null, avatar_url: null, role: 'user' }]
  await page.goto('/profile')
  await page.getByRole('button', { name: 'Modifier le profil' }).click()
  await page.getByPlaceholder(/^Ex : Julie/).fill('Sam')
  await page.getByRole('button', { name: 'Enregistrer le profil' }).click()
  await expect.poll(() => account.rows('profiles')[0]?.username).toBe('Sam')
})

test('une recette ne perd pas son titre, et se retire de la vue des autres', async ({ page, account }) => {
  const recipe = account.rows('recipes')[0]!
  await page.goto('/recipes/7/edit')
  const title = page.getByPlaceholder(/Lasagnes/)
  await title.fill('   ')
  await page.getByRole('button', { name: 'Enregistrer les modifications' }).click()
  await expect(page.getByText('Donnez un titre à votre recette.')).toBeVisible()
  expect(account.rows('recipes')[0]?.title).toBe(recipe.title)

  await title.fill('Risotto du soir')
  await expect(page.getByRole('radio', { name: /^Partagée/ })).toBeChecked()
  await page.getByText('Vous seul la voyez.').click()
  await page.getByRole('button', { name: 'Enregistrer les modifications' }).click()
  await expect.poll(() => account.rows('recipes')[0]?.status).toBe('draft')
  expect(account.rows('recipes')[0]?.title).toBe('Risotto du soir')
})

test('un avis part seulement avec une note choisie par la personne', async ({ page, account }) => {
  await page.goto('/recipes/7')
  await page.getByRole('button', { name: 'Publier mon avis' }).click()
  await expect(page.getByText('Choisissez de 1 à 5 étoiles avant de publier.')).toBeVisible()
  expect(account.rows('recipe_reviews')).toHaveLength(0)

  await page.getByRole('button', { name: 'Mettre 3 étoiles' }).click()
  await page.getByRole('button', { name: 'Publier mon avis' }).click()
  await expect.poll(() => account.rows('recipe_reviews')[0]?.rating).toBe(3)
})

test('retirer la photo d’un avis l’enlève et efface le fichier', async ({ page, account }) => {
  const image_url = 'https://demo.supabase.co/storage/v1/object/public/recipe-images/public/avis.jpg'
  account.tables.recipe_reviews = [
    { id: 3, recipe_id: 7, user_id: USER_ID, rating: 4, comment: 'Bon', image_url, created_at: '2026-01-01T10:00:00Z', updated_at: '2026-01-01T10:00:00Z' },
  ]
  const erased: string[] = []
  await page.route('**/storage/v1/object/recipe-images', (route) => {
    if (route.request().method() === 'DELETE') erased.push(route.request().postData() ?? '')
    return route.fulfill({ json: [], headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } })
  })
  await page.goto('/recipes/7')
  await page.getByRole('button', { name: 'Retirer la photo' }).click()
  await page.getByRole('button', { name: 'Modifier mon avis' }).click()
  await expect.poll(() => account.rows('recipe_reviews')[0]?.image_url).toBeNull()
  await expect.poll(() => erased.length).toBe(1)
  expect(erased[0]).toContain('public/avis.jpg')
})

test('le menu Collection reste entier à l’écran sur téléphone', async ({ page, account }) => {
  account.tables.recipe_collections = []
  account.tables.recipe_collection_items = []
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/recipes/7')
  await page.locator('main button', { hasText: 'Collection' }).click()
  const field = page.getByLabel('Nom de la nouvelle collection')
  await expect(field).toBeInViewport({ ratio: 1 })
  await field.fill('Desserts')
  await page.keyboard.press('Escape')
  await expect(field).toHaveCount(0)
})

test('un lien d’invitation se retrouve après rechargement et s’annule', async ({ page, account }) => {
  account.tables.shopping_invites = []
  account.procedures.list_shopping_shares = () => []
  account.procedures.create_shopping_invite = () => {
    const code = 'a'.repeat(32)
    const expires_at = new Date(Date.now() + 7 * 86_400_000).toISOString()
    account.rows('shopping_invites').push({ code, owner_id: USER_ID, created_at: new Date().toISOString(), expires_at, used_at: null })
    return code
  }
  await page.goto('/shopping-list')
  await page.getByRole('button', { name: 'Créer un lien' }).click()
  const link = page.getByLabel('Lien d’invitation')
  await expect(link).toHaveValue(/\/a{32}$/)
  await page.reload()
  await expect(link).toHaveValue(/\/a{32}$/)
  await page.getByRole('button', { name: 'Annuler ce lien' }).click()
  await expect(link).toHaveCount(0)
  expect(account.rows('shopping_invites')).toHaveLength(0)
})

test('le planning et la liste s’impriment sans page blanche', async ({ page }) => {
  await page.goto('/shopping-list')
  await addItem(page, 'tomates')
  await expect(tick(page, /^Cocher .*tomates/i)).toBeVisible()
  for (const path of ['/shopping-list', '/planning']) {
    await page.goto(path)
    await expect(page.locator('main .pop-title').first()).toBeVisible()
    const file = (await page.pdf({ format: 'A4' })).toString('latin1')
    expect(file.match(/\/Type\s*\/Page\b/g)?.length, path).toBeLessThanOrEqual(2)
  }
})

test('retirer sa photo de profil l’enlève et efface le fichier', async ({ page, account }) => {
  const avatar_url = `https://demo.supabase.co/storage/v1/object/public/avatars/${USER_ID}/avatar-1.jpg`
  account.tables.profiles = [{ user_id: USER_ID, username: 'Moi', bio: '', avatar_url, role: 'user' }]
  const erased: string[] = []
  await page.route('**/storage/v1/object/avatars', (route) => {
    if (route.request().method() === 'DELETE') erased.push(route.request().postData() ?? '')
    return route.fulfill({ json: [], headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } })
  })
  await page.goto('/profile')
  await page.getByRole('button', { name: 'Modifier le profil' }).click()
  await page.getByRole('button', { name: 'Retirer la photo' }).click()
  await page.getByRole('button', { name: /^Enregistrer/ }).click()
  await expect.poll(() => account.rows('profiles')[0]?.avatar_url).toBe('')
  await expect.poll(() => erased.join()).toContain(`${USER_ID}/avatar-1.jpg`)
})

test('se déconnecter ne ferme que la session de cet appareil', async ({ page }) => {
  await page.goto('/profile')
  const logout = page.waitForRequest(/\/auth\/v1\/logout/)
  await page.locator('main').getByRole('button', { name: 'Déconnexion' }).click()
  expect((await logout).url()).toContain('scope=local')
})

test('le lien « Créer mon compte » de la vitrine ouvre l’inscription', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.clear())
  await page.goto('/auth?inscription')
  await expect(page.locator('input[autocomplete="new-password"]')).toBeVisible()
  await page.goto('/auth')
  await expect(page.locator('input[autocomplete="current-password"]')).toBeVisible()
})

test('une nouvelle recette est privée, sauf si on choisit de la partager', async ({ page, account }) => {
  const add = async (title: string, isShared: boolean) => {
    await page.goto('/add-recipe')
    await page.getByPlaceholder(/Lasagnes/).fill(title)
    await expect(page.getByRole('radio', { name: /^Privée/ })).toBeChecked()
    if (isShared) await page.getByText('Partagée', { exact: true }).click()
    await page.getByRole('button', { name: 'Ajouter la recette' }).click()
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    return account.rows('recipes').find((row) => row.title === title)?.status
  }
  expect(await add('Tarte partagée', true)).toBe('published')
  await expect(page.getByText('🔒 Privée')).toHaveCount(0)
  expect(await add('Tarte secrète', false)).toBe('draft')
  await expect(page.getByText('🔒 Privée')).toBeVisible()

  await page.goto('/my-recipes')
  await page.getByLabel('Filtrer par visibilité').selectOption('draft')
  await expect(page.locator('article h3')).toHaveText(['Tarte secrète'])
})

test('la saisie n’est plus gardée pendant l’enregistrement, sinon elle reviendrait ensuite', async ({ page }) => {
  await page.route('**/rest/v1/recipes*', async (route) => {
    if (route.request().method() === 'POST') await new Promise((resolve) => setTimeout(resolve, 2000))
    await route.fallback()
  })
  await page.goto('/add-recipe')
  await page.getByPlaceholder(/Lasagnes/).fill('Tarte partagée')
  // Enregistrer juste après un changement : la sauvegarde automatique (600 ms) est encore en attente.
  await page.getByText('Partagée', { exact: true }).evaluate((choice: HTMLElement) => {
    choice.click()
    setTimeout(() => choice.closest('form')?.requestSubmit(), 50)
  })
  await expect(page.getByRole('button', { name: 'Enregistrement...' })).toBeVisible()
  await page.waitForTimeout(1000)
  expect(await page.evaluate(() => window.localStorage.getItem('recettes-add-autosave') ?? '')).not.toContain('published')
  await expect(page.getByRole('heading', { level: 1, name: 'Tarte partagée' })).toBeVisible()
  await page.goto('/add-recipe')
  await expect(page.getByPlaceholder(/Lasagnes/)).toHaveValue('')
  await expect(page.getByRole('radio', { name: /^Privée/ })).toBeChecked()
})

test('partager le lien d’une recette privée demande d’abord de la rendre visible', async ({ page, account }) => {
  Object.assign(account.rows('recipes')[0]!, { status: 'draft', servings: 1, ingredients: ['80 de beurre', '400 g de pâtes crues'], tags: ['Rapide', 'Healthy'], prep_time: 15, cook_time: 40 })
  await page.goto('/recipes/7')
  await page.getByRole('button', { name: /Copier$/ }).click()
  // Une unité oubliée et une étiquette contredite préviennent, sans rien bloquer.
  await expect(page.getByText(/80 de beurre.: voulez-vous dire 80 g.\?/)).toBeVisible()
  await expect(page.getByText(/« Rapide » est cochée, mais la recette demande 55 min/)).toBeVisible()
  await expect(page.getByText(/« Healthy » est cochée, mais la recette compte environ \d+ kcal/)).toBeVisible()
  await page.getByRole('button', { name: 'Annuler' }).click()
  expect(account.rows('recipes')[0]?.status).toBe('draft')
  await page.getByRole('button', { name: /Copier$/ }).click()
  await page.getByRole('button', { name: 'Tout le monde' }).click()
  await expect.poll(() => account.rows('recipes')[0]?.status).toBe('published')
  await expect(page.getByText('🔒 Privée')).toHaveCount(0)
})

test('un planning arrivé pendant l’ouverture de la page n’est pas effacé par le repas suivant', async ({ page, account }) => {
  account.tables.meal_plan_entries = ['monday', 'tuesday', 'sunday'].map((day_key) => ({
    user_id: USER_ID, day_key, meal_key: 'lunch', recipe_id: 7,
  }))
  // Le compte répond juste avant que la page se mette à l'écoute : son signal est perdu.
  await page.addInitScript(() => {
    const listen = window.addEventListener.bind(window)
    let listeners = 0
    window.addEventListener = ((...args: Parameters<typeof listen>) => {
      if (args[0] === 'cr-planner-change' && ++listeners === 2) {
        const meals = { lunch: '7' }
        const planner = JSON.stringify({ monday: meals, tuesday: meals, sunday: meals })
        localStorage.setItem('carnet-recettes-weekly-planner', planner)
      }
      listen(...args)
    }) as typeof window.addEventListener
  })
  await page.route('**/rest/v1/meal_plan_entries?select*', async (route) => {
    await page.waitForFunction(() => localStorage.getItem('carnet-recettes-weekly-planner'))
    await route.fallback()
  })
  await page.goto('/planning')
  await expect(page.getByRole('button', { name: /^Retirer/ }).first()).toBeVisible()
  await page.getByRole('button', { name: '+ Ajouter' }).first().click()
  await page.getByRole('dialog').getByRole('button', { name: /Risotto/ }).first().click()
  await expect.poll(() => account.rows('meal_plan_entries').length).toBe(4)
  await page.waitForTimeout(800)
  expect(account.rows('meal_plan_entries')).toHaveLength(4)
})

test('la liste de courses suit le nombre de personnes et les repas prévus', async ({ page, account }) => {
  // La recette est écrite pour 4.
  await page.route('**/auth/v1/user', async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback()
    const { data } = route.request().postDataJSON() as { data: Record<string, unknown> }
    const user = { ...account.session.user, user_metadata: data }
    await route.fulfill({ json: user, headers: { 'access-control-allow-origin': '*' } })
  })
  const list = () => account.rows('shopping_list_items').map((row) => `${row.text}${row.checked ? ' (pris)' : ''}`).sort()
  const plan = async () => {
    await page.getByRole('button', { name: '+ Ajouter' }).first().click()
    await page.getByRole('dialog').getByRole('button', { name: /Risotto/ }).first().click()
  }

  await page.goto('/planning')
  await plan()
  await expect.poll(list).toEqual(['200 g champignons', '300 g riz'])
  // Prévue une seconde fois : le double.
  await plan()
  await expect.poll(list).toEqual(['400 g champignons', '600 g riz'])

  // Deux à table, au clavier depuis la position d'attente (4).
  await page.getByRole('slider', { name: 'À table' }).focus()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect.poll(list).toEqual(['200 g champignons', '300 g riz'])

  // Riz déjà acheté : retirer un repas ne laisse que les champignons à ajuster.
  account.rows('shopping_list_items').find((row) => row.text === '300 g riz')!.checked = true
  await page.getByRole('button', { name: /^Retirer/ }).first().click()
  await expect.poll(list).toEqual(['100 g champignons', '300 g riz (pris)'])

  // Plus prévue du tout : ce qui est pris reste, le reste part.
  await page.getByRole('button', { name: /^Retirer/ }).first().click()
  await expect.poll(list).toEqual(['300 g riz (pris)'])
  // Prévue de nouveau plus tard : tout est à acheter, rien n'est oublié.
  await plan()
  await expect.poll(list).toEqual(['100 g champignons', '150 g riz', '300 g riz (pris)'])
})

for (const isShared of [false, true]) {
  test(`modifier puis supprimer une recette prévue corrige ses lignes, et elles seules${isShared ? ' (liste partagée)' : ''}`, async ({ page, account }) => {
    const other = '22222222-2222-4222-8222-222222222222'
    const owner = isShared ? other : USER_ID
    if (isShared) {
      account.procedures.list_shopping_shares = () => [
        { owner_id: other, member_id: USER_ID, owner_email: 'lea@exemple.fr', member_email: 'essai@exemple.fr' },
      ]
    }
    const recipe = account.rows('recipes')[0]!
    recipe.ingredients = ['20 g de beurre', '200 g de farine', '4 pommes']
    account.tables.recipes.push({ ...recipe, id: 8, title: 'Sablés', ingredients: ['50 g de beurre'] })
    const slot = (day: string, id: number, people: number | null) => ({ user_id: USER_ID, day_key: day, meal_key: 'dinner', recipe_id: id, people })
    account.tables.meal_plan_entries = [slot('wednesday', 7, 2), slot('friday', 8, null)]
    const line = (id: number, text: string, recipe_id: number | null, checked = false, added_by = USER_ID) => ({
      id, user_id: owner, recipe_id, text, checked, added_by, created_at: new Date(Date.now() - id * 1000).toISOString(),
    })
    account.tables.shopping_list_items = [
      line(1, '10 g de beurre', 7, false, isShared ? other : USER_ID),
      line(2, '100 g de farine', 7, true),
      line(3, '2 pommes', 7),
      line(4, '50 g de beurre', 8),
      line(5, '10 g de beurre', null, false, owner),
    ]
    const list = () =>
      account.rows('shopping_list_items').map((row) => `${Number(row.id) > 999 ? '+' : row.id} ${row.text}${row.checked ? ' (pris)' : ''}`).sort()

    await page.goto('/planning')
    await expect(page.locator('.screen-planning').getByText(/· 2 pers\./)).toBeVisible()
    await page.goto('/recipes/7/edit')
    await page.getByPlaceholder('Ingrédient 1', { exact: true }).fill('40 g de beurre')
    await page.getByPlaceholder('Ingrédient 2', { exact: true }).fill('300 g de farine')
    await page.getByRole('button', { name: 'Enregistrer les modifications' }).click()
    await expect(page).toHaveURL(/\/recipes\/7$/)
    expect(list()).toEqual([
      '+ 50 g de farine', '1 20 g de beurre', '2 100 g de farine (pris)', '3 2 pommes', '4 50 g de beurre', '5 10 g de beurre',
    ])
    // La vraie base range elle-même l'article dans la liste commune (migration 0032).
    for (const row of account.rows('shopping_list_items')) row.user_id = owner

    await page.goto('/shopping-list')
    // L'écran additionne : cette recette (20), les sablés (50) et l'article tapé à la main (10).
    await expect(page.getByText('80 g de beurre').first()).toBeVisible()
    await page.goto('/recipes/7')
    await page.getByRole('button', { name: /Supprimer/ }).filter({ visible: true }).first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('Cette action est définitive. Elle est prévue mercredi au dîner. Ce repas et ses ingrédients seront retirés. Les articles déjà cochés restent dans la liste.')
    await dialog.getByRole('button', { name: 'Supprimer', exact: true }).click()
    await expect(page).toHaveURL(/\/recipes$/)
    expect(list()).toEqual(['2 100 g de farine (pris)', '4 50 g de beurre', '5 10 g de beurre'])
    await expect.poll(() => account.rows('meal_plan_entries').map((row) => row.recipe_id)).toEqual([8])
    await page.goto('/shopping-list')
    await expect(page.getByText('60 g de beurre').first()).toBeVisible()
  })
}

test('le nombre de personnes choisi sur la fiche suit partout', async ({ page, account }) => {
  await page.route('**/auth/v1/user', async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback()
    const { data } = route.request().postDataJSON() as { data: Record<string, unknown> }
    const user = { ...account.session.user, user_metadata: data }
    await route.fulfill({ json: user, headers: { 'access-control-allow-origin': '*' } })
  })
  account.rows('recipes')[0].servings = 2
  const total = page.getByText(/Coût total estimé pour/)
  const cost = async () => Number((await total.innerText()).match(/([\d,]+) €/)![1].replace(',', '.'))
  const list = () => account.rows('shopping_list_items').map((row) => row.text).sort()

  await page.goto('/recipes/7')
  await expect(total).toContainText('pour 2 personnes')
  const two = await cost()
  const perPerson = await page.getByText('/ pers.', { exact: true }).locator('..').innerText()
  const step = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await step('−')
  await expect(total).toContainText('pour 1 personne')
  expect(Math.abs((await cost()) - two / 2)).toBeLessThanOrEqual(0.011)
  await step('+')
  await step('+')
  await expect(total).toContainText('pour 3 personnes')
  expect(Math.abs((await cost()) - two * 1.5)).toBeLessThanOrEqual(0.011)
  await step('+')
  await expect(total).toContainText('pour 4 personnes')
  expect(Math.abs((await cost()) - two * 2)).toBeLessThanOrEqual(0.011)
  await expect(page.getByText('/ pers.', { exact: true }).locator('..')).toHaveText(perPerson, { useInnerText: true })

  await page.getByRole('button', { name: /Ajouter au planning/ }).click()
  await expect.poll(list).toEqual(['400 g champignons', '600 g riz'])
  await expect.poll(() => account.rows('meal_plan_entries')[0]?.people).toBe(4)

  // Autre appareil : le nombre vient du compte.
  await page.evaluate(() => {
    localStorage.removeItem('carnet-recettes-weekly-planner')
    localStorage.removeItem('cr-planner-synced')
  })
  await page.goto('/planning')
  const screen = page.locator('.screen-planning')
  await expect(screen.getByText(/· 4 pers\./)).toBeVisible()
  await expect(screen.getByText('4 pers.', { exact: true })).toBeVisible()

  // « À table » vaut pour tous les repas prévus.
  await page.getByRole('slider', { name: 'À table' }).focus()
  await page.keyboard.press('ArrowLeft')
  await expect(screen.getByText(/· 3 pers\./)).toBeVisible()
  await expect.poll(list).toEqual(['300 g champignons', '450 g riz'])
  await expect.poll(() => account.rows('meal_plan_entries')[0]?.people).toBe(null)

  await screen.getByRole('link', { name: 'Risotto aux champignons', exact: true }).first().click()
  await expect(total).toContainText('pour 3 personnes')
})

test('les articles habituels se remettent dans la liste en les touchant', async ({ page, account }) => {
  // « lait » était déjà dans la liste avant que la page ne retienne les habituels.
  account.tables.shopping_list_items = [
    { id: 1, user_id: USER_ID, recipe_id: null, text: 'lait', checked: false, created_at: new Date().toISOString() },
  ]
  await page.goto('/shopping-list')
  await expect(tick(page, /^Cocher .*lait/i)).toBeVisible()
  await page.getByRole('button', { name: 'Vider la liste' }).click()
  await page.getByRole('button', { name: 'Tout vider' }).click()
  await page.getByRole('button', { name: 'Remettre lait dans la liste' }).click()
  await addItem(page, '6 œufs')
  await expect.poll(() => account.rows('shopping_list_items').length).toBe(2)
  // Déjà à acheter : pas proposés.
  await expect(page.getByRole('heading', { name: 'Vos habituels' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Vider la liste' }).click()
  await page.getByRole('button', { name: 'Tout vider' }).click()
  await expect.poll(() => account.rows('shopping_list_items').length).toBe(0)
  await page.reload()
  await page.getByRole('button', { name: 'Remettre 6 œufs dans la liste' }).click()
  await expect.poll(() => account.rows('shopping_list_items').map((row) => row.text)).toEqual(['6 œufs'])
  await expect(page.getByRole('button', { name: 'Remettre 6 œufs dans la liste' })).toHaveCount(0)

  const usual = page.getByRole('region', { name: 'Vos habituels' })
  await usual.getByRole('button', { name: 'Modifier' }).click()
  await usual.getByRole('button', { name: 'Ne plus proposer lait' }).click()
  await page.reload()
  await expect(tick(page, /^Cocher .*œufs/i)).toBeVisible()
  await expect(usual).toHaveCount(0)
})

test('un lien abîmé répond « introuvable » sans signaler de panne', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => message.type() === 'error' && !message.text().startsWith('Failed to load') && errors.push(message.text()))
  for (const [path, text] of [
    ['/users/abc', 'Profil introuvable'],
    ['/users/00000000-0000-4000-8000-00000000dead', 'Profil introuvable'],
    ['/recipes/999999999999999999999', 'Recette introuvable'],
    ['/recipes/abc/edit', 'Recette introuvable'],
    ['/collections/abc', 'Collection introuvable'],
  ]) {
    await page.goto(path)
    await expect(page.getByText(text).first()).toBeVisible()
  }
  expect(errors).toEqual([])
})

for (const [device, width] of [['téléphone', 390], ['ordinateur', 1280]] as const) {
  test(`sans compte, chaque « Créer mon carnet » ouvre l’inscription (${device})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.addInitScript(() => window.localStorage.clear())
    for (const position of [0, 1]) {
      await page.goto('/')
      const buttons = page.getByRole('link', { name: 'Créer mon carnet' })
      await expect(buttons).toHaveCount(2)
      await buttons.nth(position).click()
      // À l'écran sans faire défiler, pas seulement dans la page.
      await expect(page.locator('input[autocomplete="new-password"]')).toBeInViewport({ ratio: 1 })
    }

    // `/auth` seul reste la connexion, même en venant de l'inscription.
    if (width < 1024) await page.getByRole('button', { name: /menu/i }).first().click()
    await page.getByRole('link', { name: 'Se connecter' }).filter({ visible: true }).click()
    await expect(page.locator('input[autocomplete="current-password"]')).toBeVisible()
  })
}

test('le pied de page mène aux prix et à l’abonnement', async ({ page }) => {
  await page.goto('/')
  const footer = page.locator('footer')
  await expect(footer.getByRole('link', { name: 'Tarifs' })).toHaveAttribute('href', 'https://lescarnets.app/#tarifs')
  await expect(footer.getByRole('link', { name: 'Mon abonnement' })).toHaveAttribute('href', 'https://lescarnets.app/#hub')
})

test('la page Recettes met en avant les dernières publiées, puis les mieux notées par d’autres', async ({ page, account }) => {
  const [risotto] = account.rows('recipes')
  account.tables.recipes = [
    { ...risotto, id: 1, title: 'Avec photo', image_url: 'https://demo.supabase.co/photo.jpg' },
    { ...risotto, id: 2, title: 'Notée par son autrice' },
    { ...risotto, id: 3, title: 'Récente' },
    { ...risotto, id: 4, title: 'Plus récente' },
    { ...risotto, id: 5, title: 'Encore privée', status: 'draft' },
  ]
  const review = (recipe_id: number, user_id: string, rating: number, id: number) => ({
    id, recipe_id, user_id, rating, comment: '', image_url: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  })
  account.tables.recipe_reviews = [review(2, USER_ID, 5, 1)]
  const section = page.locator('div.rounded-3xl').filter({ has: page.getByRole('heading', { name: 'Dernières recettes publiées' }) }).last()
  await page.goto('/recipes')
  await expect(section.locator('article h3')).toHaveText(['Avec photo', 'Plus récente', 'Récente'])
  await expect(page.getByText('Les mieux notées du moment')).toHaveCount(0)
  // Toutes les familles sont montrées, même vides.
  await expect(page.getByRole('heading', { name: 'Plats & accompagnements' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Petit-déjeuner/ })).toBeVisible()

  const people = ['a', 'b', 'c'].map((letter) => `${letter.repeat(8)}-0000-4000-8000-000000000000`)
  account.tables.recipe_reviews = [1, 2, 3].flatMap((id) => people.map((person, index) => review(id, person, id + 2, id * 10 + index)))
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Les mieux notées du moment' })).toBeVisible()
  await expect(page.locator('article h3')).toHaveText(['Récente', 'Notée par son autrice', 'Avec photo'])
})

test('partager une recette incomplète prévient sans bloquer, et le texte reste tel quel', async ({ page, account }) => {
  await page.goto('/add-recipe')
  await page.getByPlaceholder(/Lasagnes/).fill('Salade')
  await page.getByPlaceholder('Ingrédient 1').fill('200gr de pâtes')
  await page.getByPlaceholder('Étape 1').fill('Ajouter un filet d’huile d’olive.')
  await expect(page.getByText('À vérifier avant de partager')).toHaveCount(0)
  await page.getByText('Partagée', { exact: true }).click()
  await expect(page.getByText(/pas de photo/)).toBeVisible()
  await expect(page.getByText(/huile d’olive \(étape 1\)/)).toBeVisible()
  await page.getByRole('button', { name: 'Ajouter la recette' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Salade' })).toBeVisible()
  await expect(page.getByText('200 g de pâtes').filter({ visible: true }).first()).toBeVisible()
  expect(account.rows('recipes').find((row) => row.title === 'Salade')).toMatchObject({
    status: 'published',
    ingredients: ['200gr de pâtes'],
  })
})

test('une recette pour les amis reste privée pour les autres', async ({ page, account }) => {
  const FRIEND = 'aaaaaaaa-0000-4000-8000-000000000000'
  const STRANGER = 'bbbbbbbb-0000-4000-8000-000000000000'
  const follow = (follower_id: string, following_id: string) => ({ follower_id, following_id })
  account.tables.profiles = [{ user_id: FRIEND, username: 'Léa' }, { user_id: STRANGER, username: 'Paul' }]
  account.tables.user_follows = [follow(USER_ID, FRIEND), follow(FRIEND, USER_ID), follow(USER_ID, STRANGER)]

  // Depuis le formulaire : les amis sont nommés, la base garde la recette privée.
  await page.goto('/add-recipe')
  await page.getByPlaceholder(/Lasagnes/).fill('Tarte des amis')
  await page.getByRole('radio', { name: /^Amis/ }).check({ force: true })
  await expect(page.getByText('Visible par Léa.')).toBeVisible()
  await page.getByRole('button', { name: 'Ajouter la recette' }).click()
  await expect(page.getByText('👥 Amis')).toBeVisible()
  const saved = account.rows('recipes').find((row) => row.title === 'Tarte des amis')
  expect(saved).toMatchObject({ status: 'draft', shared_with_friends: true })

  // Depuis « Copier le lien » d'une recette privée.
  Object.assign(account.rows('recipes')[0]!, { status: 'draft', shared_with_friends: false })
  await page.goto('/recipes/7')
  await page.getByRole('button', { name: /Copier$/ }).click()
  await page.getByRole('button', { name: 'Mes amis seulement' }).click()
  await expect.poll(() => account.rows('recipes')[0]).toMatchObject({ status: 'draft', shared_with_friends: true })

  // Dans les listes : celles des amis, pas celles des autres.
  const [risotto] = account.rows('recipes')
  account.tables.recipes = [
    { ...risotto, id: 20, user_id: FRIEND, title: 'Quiche de Léa' },
    { ...risotto, id: 21, user_id: STRANGER, title: 'Soupe de Paul' },
  ]
  await page.goto('/recipes?vue=toutes')
  await expect(page.getByText('0 recette trouvée')).toBeVisible()
  await page.getByRole('radio', { name: 'Amis' }).click()
  await expect(page.locator('article h3')).toHaveText(['Quiche de Léa'])
})

test('une adresse inconnue le dit, sans renvoyer à l’accueil', async ({ page }) => {
  await page.goto('/page-inexistante-test')
  await expect(page.getByRole('heading', { name: 'Cette page n’existe pas' })).toBeVisible()
  await page.getByRole('link', { name: 'Retour à l’accueil' }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('une recette à vérifier n’est jamais donnée pour sans gluten, ni placée au planning', async ({ page, account }) => {
  const base = account.rows('recipes')[0]
  account.rows('recipes').push({
    ...base,
    id: 13,
    title: 'Lentilles saucisses',
    ingredients: ['4 saucisses de Toulouse', '250 g de lentilles', '1 cube de bouillon volaille'],
  })
  await page.clock.setFixedTime(new Date(2026, 11, 24, 10))
  const notice = page.getByText('En cas d’allergie ou d’intolérance, vérifiez toujours les étiquettes.')
  const reason = 'À vérifier\u00a0: 4 saucisses de Toulouse, 1 cube de bouillon volaille'

  await page.goto('/recipes?vue=toutes')
  await expect(page.getByRole('heading', { name: 'Lentilles saucisses' })).toBeVisible()
  await expect(notice).toHaveCount(0)
  await page.getByRole('button', { name: 'Sans gluten' }).click()
  await expect(notice).toBeVisible()
  const group = page.getByRole('region', { name: 'À vérifier' })
  await expect(group.getByText(reason)).toBeVisible()
  await expect(group.getByRole('heading', { name: 'Lentilles saucisses' })).toBeVisible()
  await expect(group.getByRole('heading', { name: 'Risotto aux champignons' })).toHaveCount(0)
  await expect(page.getByText('1 recette trouvée, 1 à vérifier')).toBeVisible()

  await page.goto('/planning')
  await page.getByRole('button', { name: 'Sans gluten' }).click()
  await expect(notice).toBeVisible()
  await page.getByRole('button', { name: /Remplir la semaine/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^(À partir d’aujourd’hui|Toute la semaine)/ }).first().click()
  await expect(page.getByText('Une recette à vérifier n’a pas été ajoutée')).toBeVisible()
  await expect(page.getByText(reason)).toBeVisible()
  const planned = await page.evaluate(() => localStorage.getItem('carnet-recettes-weekly-planner') ?? '')
  // Un seul risotto, et les autres repas vides plutôt qu'une recette incertaine.
  expect(planned).toContain('"7"')
  expect(planned).not.toContain('"13"')
})

const WEEK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
for (const { label, key, date } of [
  { label: 'Lundi', key: 'monday', date: 21 },
  { label: 'Jeudi', key: 'thursday', date: 24 },
  { label: 'Dimanche', key: 'sunday', date: 27 },
]) {
  test(`le planning part du jour même : ${label.toLowerCase()}`, async ({ page, account }) => {
    await page.clock.setFixedTime(new Date(2026, 11, date, 10))
    const isMonday = key === 'monday'
    const ahead = WEEK.slice(WEEK.indexOf(key))
    const meals = () => account.rows('meal_plan_entries').map((row) => `${row.day_key} ${row.meal_key} ${row.recipe_id}`)
    if (!isMonday) account.tables.meal_plan_entries = [{ user_id: USER_ID, day_key: 'monday', meal_key: 'lunch', recipe_id: 7 }]

    // Fiche recette : le jour proposé est aujourd'hui.
    await page.goto('/recipes/7')
    const day = page.getByLabel('Jour du planning')
    await expect(day).toHaveValue(key)
    await expect(day.locator('option:checked')).toHaveText(`${label} (aujourd’hui)`)

    await page.goto('/planning')
    const marked = page.locator('[aria-current="date"]')
    await expect(marked).toHaveCount(1)
    await expect(marked.getByRole('heading', { name: label })).toBeVisible()
    await expect(marked.getByText('Aujourd’hui')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Retirer Déjeuner' })).toHaveCount(isMonday ? 0 : 1)

    const fill = page.getByRole('button', { name: /Remplir la semaine/ })
    await fill.click()
    if (isMonday) {
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect.poll(meals).toEqual(['monday lunch 7'])
    } else {
      // Le risotto de lundi est gardé : il ne revient pas, et on propose de le répéter.
      await page.getByRole('dialog').getByRole('button', { name: 'Annuler' }).click()
      await fill.click()
      await page.getByRole('dialog').getByRole('button', { name: /^À partir d’aujourd’hui/ }).click()
      await expect(page.getByText(/sont déjà toutes prévues plus tôt dans la semaine/)).toBeVisible()
      expect(meals()).toEqual(['monday lunch 7'])
    }

    await page.getByRole('button', { name: 'Compléter en répétant des plats' }).click()
    await expect(page.getByText(/Cases complétées avec des plats répétés/)).toBeVisible()
    const expected = [...new Set(['monday', ...ahead])].map((name) => `${name} lunch 7`).sort()
    await expect.poll(() => meals().sort()).toEqual(expected)
    await expect(page.getByRole('button', { name: 'Compléter en répétant des plats' })).toHaveCount(0)

    if (!isMonday) {
      // Les jours passés, seulement si on le demande : le risotto est posé une fois, lundi.
      await fill.click()
      await page.getByRole('dialog').getByRole('button', { name: /^Toute la semaine/ }).click()
      await expect.poll(meals).toEqual(['monday lunch 7'])
    }
  })
}

test('le frigo ne prend pas le lait concentré pour du lait', async ({ page, account }) => {
  account.rows('recipes')[0].ingredients = ['250 g de lait concentré sucré', '2 pâte feuilletée pur beurre', '50 g d’oignon rouge', '2 œufs']
  await page.goto('/frigo')
  await page.getByLabel('Ingrédients présents dans votre frigo').fill('oeuf, oignons, lait, beurre, sel')
  const column = (title: string) => page.getByRole('article').getByText(title, { exact: true }).locator('..').locator('span')
  await expect(column('Vous avez déjà')).toHaveText(['50 g d’oignon rouge', '2 œufs'])
  await expect(column('Il manque')).toHaveText(['250 g de lait concentré sucré', '2 pâte feuilletée pur beurre'])
  await expect(page.getByText(/quantités disponibles ne sont pas vérifiées/)).toBeVisible()
})

/** Répond à l'inscription et à la connexion, et garde ce qui a été envoyé. */
async function answerAuth(page: Page, account: { session: unknown }) {
  const sent: Record<string, unknown>[] = []
  await page.route(/\/auth\/v1\/(signup|token)/, async (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown> | null
    const isSignUp = route.request().url().includes('/signup')
    if (isSignUp && body) sent.push(body)
    await route.fulfill({
      status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
      // Inscription : l'adresse reste à confirmer, comme sur la vraie base.
      body: JSON.stringify(isSignUp ? { id: USER_ID, aud: 'authenticated', email: 'julie@exemple.fr', identities: [{ id: '1' }] } : account.session),
    })
  })
  return sent
}

test('aucun compte ne se crée sans accepter les conditions', async ({ page, account }) => {
  await page.addInitScript(() => window.localStorage.clear())
  const sent = await answerAuth(page, account)
  await page.goto('/auth?inscription')
  const terms = page.getByRole('checkbox', { name: /J’accepte les conditions d’utilisation et la politique de confidentialité/ })
  const create = page.locator('form button[type=submit]')
  for (const [name, href] of [['conditions d’utilisation', 'https://lescarnets.app/#cgu'], ['politique de confidentialité', 'https://lescarnets.app/#confidentialite']]) {
    const link = page.locator('form').getByRole('link', { name })
    await expect(link).toHaveAttribute('href', href)
    await expect(link).toHaveAttribute('target', '_blank')
  }
  await page.locator('input[autocomplete="nickname"]').fill('Julie')
  await page.locator('input[type=email]').fill('julie@exemple.fr')
  const password = page.getByPlaceholder('Minimum 6 caractères')
  await password.fill('secret1')

  await expect(terms).not.toBeChecked()
  await expect(create).toBeDisabled()
  await password.press('Enter')
  // Même en forçant l'envoi du formulaire, rien ne part.
  await page.locator('form').evaluate((form) => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
  await expect(page.getByText(/^Acceptez les conditions d’utilisation/)).toBeVisible()
  expect(sent).toEqual([])

  await terms.check()
  await create.click()
  await expect(page.getByText(/^Compte créé/)).toBeVisible()
  expect(sent).toHaveLength(1)
  expect(sent[0].data).toMatchObject({ terms_version: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) })
})

for (const width of [375, 1440]) {
  test(`une page réservée dit pourquoi, puis on y revient après connexion (${width} px)`, async ({ page, account }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.addInitScript(() => window.localStorage.clear())
    await answerAuth(page, account)
    await page.goto('/planning')
    await expect(page.getByRole('heading', { name: 'Créez votre carnet pour préparer vos repas de la semaine' })).toBeVisible()
    const signUp = page.locator('main').getByRole('link', { name: 'Créer mon carnet' })
    const signIn = page.locator('main').getByRole('link', { name: 'J’ai déjà un compte' })
    await expect(signUp).toBeInViewport({ ratio: 1 })
    await expect(signIn).toBeInViewport({ ratio: 1 })
    const [a, b] = [await signUp.boundingBox(), await signIn.boundingBox()]
    expect([a?.width, a?.height]).toEqual([b?.width, b?.height])
    expect(await signUp.getAttribute('class')).toBe(await signIn.getAttribute('class'))

    await signUp.click()
    await expect(page.locator('input[autocomplete="new-password"]')).toBeVisible()
    await page.goto('/planning')
    await signIn.click()
    await page.locator('input[type=email]').fill('julie@exemple.fr')
    await page.locator('input[autocomplete="current-password"]').fill('secret1')
    await page.locator('form button[type=submit]').click()
    await expect(page).toHaveURL(/\/planning$/)
    await expect(page.getByRole('heading', { name: 'Créez votre carnet pour préparer vos repas de la semaine' })).toHaveCount(0)
    await expect(page.locator('main h1:visible').first()).toBeVisible()
  })
}

test('ajouter un favori sans compte dit pourquoi, puis ramène à la recette', async ({ page, account }) => {
  await page.addInitScript(() => window.localStorage.clear())
  await answerAuth(page, account)
  const { id } = account.rows('recipes')[0]
  await page.goto(`/recipes/${id}`)
  await page.getByRole('button', { name: /favori/i }).first().click()
  await expect(page.getByRole('heading', { name: 'Créez votre carnet pour garder vos recettes favorites' })).toBeVisible()
  await page.getByRole('link', { name: 'J’ai déjà un compte' }).click()
  await page.locator('input[type=email]').fill('julie@exemple.fr')
  await page.locator('input[autocomplete="current-password"]').fill('secret1')
  await page.locator('form button[type=submit]').click()
  await expect(page).toHaveURL(new RegExp(`/recipes/${id}$`))
})

test('« Communauté » et ses compteurs ne comptent que les recettes partagées', async ({ page, account }) => {
  const [risotto] = account.rows('recipes')
  const OTHER = '33333333-3333-4333-8333-333333333333'
  const dessert = { ...risotto, category: 'Sucré' }
  account.tables.recipes = [
    { ...dessert, id: 1, title: 'Tarte privée', status: 'draft' },
    { ...dessert, id: 2, title: 'Tarte pour mes amis', status: 'draft', shared_with_friends: true },
    { ...dessert, id: 3, title: 'Tarte partagée', status: 'published' },
    { ...dessert, id: 4, title: 'Tarte de Paul', status: 'published', user_id: OTHER },
  ]
  const family = page.locator('main').locator('a, button').filter({ has: page.getByRole('heading', { name: /^Desserts?/ }) })
  const titles = page.locator('main article h3')

  // Accueil : le compteur annonce ce que le lien montre.
  await page.goto('/')
  await expect(family).toContainText('2 recettes')
  await family.click()
  await expect(titles).toHaveText(['Tarte de Paul', 'Tarte partagée'])
  await expect(page.getByText('2 recettes trouvées')).toBeVisible()

  await page.goto('/recipes')
  await expect(family).toContainText('2 recettes')
  await expect(page.getByRole('button', { name: 'Voir toutes les recettes (2)' })).toBeVisible()
  await expect(page.getByText('Tarte privée')).toHaveCount(0)

  // Une recherche dans « Communauté » dit où sont les siennes.
  await page.getByLabel('Rechercher une recette').fill('privée')
  await expect(page.getByText('Une de vos recettes non partagées correspond aussi.')).toBeVisible()
  await expect(titles).toHaveCount(0)
  await page.getByRole('button', { name: 'Voir dans Mes recettes' }).click()
  await expect(titles).toHaveText(['Tarte privée'])

  await page.getByLabel('Effacer la recherche').click()
  await expect(titles).toHaveText(['Tarte partagée', 'Tarte pour mes amis', 'Tarte privée'])
  await expect(page.getByText('3 recettes trouvées')).toBeVisible()
  // L'accueil suit l'onglet choisi.
  await page.goto('/')
  await expect(family).toContainText('3 recettes')
})

test('« Vider la liste » s’utilise entièrement au clavier', async ({ page, account }) => {
  await page.goto('/shopping-list')
  await addItem(page, 'lait')
  await expect.poll(() => account.rows('shopping_list_items').length).toBe(1)
  const opener = page.getByRole('button', { name: 'Vider la liste' })
  await opener.press('Enter')
  await expectKeyboardDialog(page, 'Vider la liste', 'Annuler')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(opener).toBeFocused()

  // Entrée sur « Annuler » ne vide rien.
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Annuler' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(opener).toBeFocused()
  expect(account.rows('shopping_list_items')).toHaveLength(1)

  // Liste vidée : le bouton a disparu, le titre reprend le focus.
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect.poll(() => account.rows('shopping_list_items').length).toBe(0)
  await expect(opener).toHaveCount(0)
  await expect(page.locator('h1').filter({ visible: true }).first()).toBeFocused()
})

test('planning : choix d’une recette et « Vider le planning » au clavier', async ({ page, account }) => {
  await page.goto('/planning')
  const add = page.getByRole('button', { name: '+ Ajouter' }).first()
  await add.press('Enter')
  const picker = page.getByRole('dialog', { name: /Ajouter une recette/ })
  await expect(picker.getByLabel('Rechercher une recette')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(add).toBeFocused()
  await page.keyboard.press('Enter')
  await picker.getByRole('button', { name: /Risotto/ }).first().press('Enter')
  await expect.poll(() => account.rows('meal_plan_entries').length).toBe(1)
  await expect(page.getByRole('dialog')).toHaveCount(0)

  const opener = page.getByRole('button', { name: 'Vider le planning' })
  await opener.press('Enter')
  await expectKeyboardDialog(page, 'Vider le planning', 'Annuler')
  await page.keyboard.press('Escape')
  await expect(opener).toBeFocused()
})

test('modifier une recette en pleine cuisson ramène à la fiche, sans perdre l’étape', async ({ page, account }) => {
  await page.goto('/recipes/7')
  await page.getByRole('button', { name: /Lancer la recette/ }).filter({ visible: true }).first().click()
  const kitchen = page.getByRole('dialog', { name: /Risotto aux champignons/ })
  await kitchen.getByRole('button', { name: /Étape suivante|Suivant/ }).first().click()
  await expect(kitchen.getByText('Servir.').first()).toBeVisible()

  await page.goto('/recipes/7/edit')
  await page.getByPlaceholder(/Lasagnes/).fill('Risotto aux cèpes')
  await page.getByRole('button', { name: 'Enregistrer les modifications' }).click()
  await expect.poll(() => account.rows('recipes')[0]?.title).toBe('Risotto aux cèpes')
  await expect(page.getByRole('heading', { name: 'Risotto aux cèpes' }).first()).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // La cuisson attend à la même étape.
  await page.getByRole('button', { name: /Étape 2 sur 2 · revenir en cuisine/ }).click()
  await expect(page.getByRole('dialog').getByText('Servir.').first()).toBeVisible()
  await page.getByRole('button', { name: 'Quitter' }).click()
  await expect(page.getByRole('button', { name: /revenir en cuisine/ })).toHaveCount(0)
})

/** Lance la recette 7 et passe à l'étape 2, avec un minuteur si demandé, puis part sur une autre page. */
async function leaveWhileCooking(page: Page, { withTimer = false } = {}) {
  await page.goto('/recipes/7')
  await page.getByRole('button', { name: /Lancer la recette/ }).filter({ visible: true }).first().click()
  const kitchen = page.getByRole('dialog', { name: /Risotto aux champignons/ })
  if (withTimer) await kitchen.getByRole('button', { name: /10 min/ }).first().click()
  await kitchen.getByRole('button', { name: /Suivant/ }).click()
  await expect(kitchen.getByText('Étape 2 sur')).toBeVisible()
  // Le bandeau a fini de vérifier la recette : la suite du test peut la faire disparaître.
  const checked = page.waitForResponse(/\/recipes\?select=id(,|%2C)steps/)
  await page.goto('/shopping-list')
  await checked
  await expect(page.getByRole('link', { name: 'Reprendre' })).toBeVisible()
}
const savedSession = (page: Page) => page.evaluate(() => localStorage.getItem('cr-cooking-session'))
const GONE = 'Cette recette n’est plus disponible.'

test('supprimer une recette en cours efface son bandeau et ses minuteurs', async ({ page, account }) => {
  account.tables.recipes[0].steps = ['Cuire 10 min.', 'Servir.']
  await leaveWhileCooking(page, { withTimer: true })
  await page.getByRole('link', { name: 'Reprendre' }).click()
  await page.getByRole('button', { name: 'Quitter' }).click()
  await page.getByRole('button', { name: /Supprimer/ }).filter({ visible: true }).first().click()
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click()
  await expect(page).toHaveURL(/\/recipes$/)
  expect(account.rows('recipes')).toEqual([])
  expect(await savedSession(page)).toBeNull()
  await page.goto('/planning')
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Reprendre' })).toHaveCount(0)
  await expect(page.getByText(GONE)).toHaveCount(0)
})

test('recette perdue ailleurs : le bandeau part et le dit une seule fois', async ({ page, account }) => {
  await leaveWhileCooking(page)
  // Supprimée sur un autre appareil, ou redevenue privée : la base ne la rend plus.
  account.tables.recipes = []
  await page.goto('/planning')
  await expect(page.getByText(GONE)).toHaveCount(1)
  await expect(page.getByRole('link', { name: 'Reprendre' })).toHaveCount(0)
  expect(await savedSession(page)).toBeNull()
  await page.goto('/shopping-list')
  await expect(page.getByLabel('Ajouter un article à la liste')).toBeVisible()
  await expect(page.getByText(GONE)).toHaveCount(0)
})

test('recette perdue juste avant « Reprendre » : la page le dit, et la session est effacée', async ({ page, account }) => {
  await leaveWhileCooking(page)
  account.tables.recipes = []
  await page.getByRole('link', { name: 'Reprendre' }).click()
  await expect(page.getByText(GONE)).toHaveCount(1)
  expect(await savedSession(page)).toBeNull()
  await page.getByRole('link', { name: /Retour aux recettes/ }).click()
  await expect(page.getByRole('link', { name: 'Reprendre' })).toHaveCount(0)
})

test('sans réseau, la reprise reste proposée', async ({ page, account }) => {
  await leaveWhileCooking(page)
  await waitForOfflineCopy(page, 'ShoppingListPage')
  await setOffline(page, account, true)
  await page.reload()
  await expect(page.getByLabel('Ajouter un article à la liste')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Reprendre' })).toBeVisible()
  await expect(page.getByText(GONE)).toHaveCount(0)
})

test('moins d’étapes : on reprend à la dernière, puis la fin normale ferme tout', async ({ page, account }) => {
  account.tables.recipes[0].steps = ['Cuire 10 min.', 'Mélanger.', 'Servir.']
  await leaveWhileCooking(page, { withTimer: true })
  await page.getByRole('link', { name: 'Reprendre' }).click()
  await page.getByRole('button', { name: /Suivant/ }).click()
  await expect(page.getByText('Étape 3 sur 3')).toBeVisible()
  account.tables.recipes[0].steps = ['Cuire 10 min.', 'Servir vite.']
  await page.goto('/shopping-list')
  await expect.poll(async () => JSON.parse((await savedSession(page)) ?? '{}').stepCount).toBe(2)
  await page.getByRole('link', { name: 'Reprendre' }).click()
  const kitchen = page.getByRole('dialog', { name: /Risotto aux champignons/ })
  await expect(kitchen.getByText('Étape 2 sur 2')).toBeVisible()
  await expect(kitchen.getByText('Servir vite.')).toBeVisible()

  await kitchen.getByRole('button', { name: 'Terminer la recette' }).click()
  await expect.poll(() => savedSession(page)).toBeNull()
  await page.goto('/planning')
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Reprendre' })).toHaveCount(0)
})

test('le mode cuisine et le menu gardent le focus, et le rendent', async ({ page }) => {
  await page.goto('/recipes/7')
  const start = page.getByRole('button', { name: /Lancer la recette/ }).filter({ visible: true }).first()
  await start.press('Enter')
  await expectKeyboardDialog(page, /Risotto aux champignons/, 'Quitter')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(start).toBeFocused()

  const menu = page.getByRole('button', { name: /menu/i }).filter({ visible: true }).first()
  await menu.press('Enter')
  await expectKeyboardDialog(page, 'Menu', 'Fermer le menu')
  await page.keyboard.press('Escape')
  await expect(menu).toBeFocused()
})

for (const width of [375, 1440]) {
  test(`« Découvrir » montre recettes et auteurs, avec ou sans compte (${width} px)`, async ({ page, account }) => {
    await page.setViewportSize({ width, height: 844 })
    const [PAUL, LEA, MARC] = ['3', '4', '5'].map((n) => `${n.repeat(8)}-3333-4333-8333-333333333333`)
    const [risotto] = account.rows('recipes')
    account.tables.recipes = [
      { ...risotto, id: 11, title: 'Tarte de Paul', user_id: PAUL },
      { ...risotto, id: 10, title: 'Soupe de Léa', user_id: LEA },
      { ...risotto, id: 9, title: 'Gratin gardé pour lui', user_id: MARC, status: 'draft' },
      { ...risotto, id: 8, title: 'Ma recette privée', status: 'draft' },
    ]
    account.tables.profiles = [
      { user_id: PAUL, username: 'Paul', bio: 'Du pain tous les dimanches.' },
      { user_id: LEA, username: 'lea@exemple.fr', bio: 'Me joindre : lea@exemple.fr' },
      { user_id: MARC, username: 'Marc', bio: '' },
    ]
    account.tables.user_follows = [{ follower_id: USER_ID, following_id: MARC, created_at: new Date().toISOString() }]
    const main = page.locator('main')
    const relations = main.getByRole('heading', { name: 'Mes relations' })
    const share = main.getByRole('link', { name: 'Partager une de mes recettes' })
    const checkShared = async () => {
      await expect(main.locator('article h3')).toHaveText(['Tarte de Paul', 'Soupe de Léa'])
      await expect(main.getByRole('link', { name: /^Voir le profil de/ })).toHaveCount(2)
      await expect(main.getByRole('link', { name: 'Voir le profil de Un gourmand' })).toBeVisible()
      await expect(main).not.toContainText('@')
      await expect(main).not.toContainText(/Gratin|Ma recette privée/)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    }

    await page.goto('/social#relations')
    await checkShared()
    await expect(relations).toBeInViewport()
    // « Abonnements » tient sur une ligne, comme « Amis ».
    const heights = await main.locator('#relations button > span:first-child').evaluateAll((labels) => labels.map((label) => label.clientHeight))
    expect(new Set(heights).size).toBe(1)
    await expect(main.getByRole('link', { name: /Marc/ })).toBeVisible()
    await expect(share).toHaveAttribute('href', '/my-recipes')

    // Sans aucune relation, le bloc disparaît.
    account.tables.user_follows = []
    await page.goto('/')
    await page.locator('footer').getByRole('link', { name: 'Découvrir' }).click()
    await checkShared()
    await expect(share).toHaveAttribute('href', '/my-recipes')
    await expect(relations).toHaveCount(0)

    // Visiteur : même contenu, et un profil ouvert sans compte.
    await page.addInitScript(() => window.localStorage.clear())
    await page.goto('/social')
    await checkShared()
    await expect(relations).toHaveCount(0)
    await main.getByRole('link', { name: 'Voir le profil de Paul' }).click()
    await expect(main.locator('h1')).toHaveText('Paul')
    await main.getByRole('button', { name: /abonner/i }).click()
    await expect(page.getByRole('heading', { name: 'Créez votre carnet pour suivre ceux des autres' })).toBeVisible()
    await page.goBack()
    await page.goBack()
    await share.click()
    await expect(page.getByRole('heading', { name: 'Créez votre carnet pour noter vos recettes' })).toBeVisible()
  })
}

test('« Découvrir » sans recette invite à partager, et propose de réessayer en cas de panne', async ({ page, account }) => {
  account.tables.recipes = []
  let isDown = true
  await page.route('**/rest/v1/recipes?*', (route) =>
    isDown
      ? route.fulfill({ status: 400, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{"message":"panne"}' })
      : route.fallback(),
  )
  await page.goto('/social')
  const retry = page.getByRole('button', { name: 'Réessayer' })
  await expect(retry).toBeVisible()
  isDown = false
  await retry.click()
  await expect(page.getByText(/la vôtre serait la première ici/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Partager une de mes recettes' })).toHaveAttribute('href', '/add-recipe')
})
