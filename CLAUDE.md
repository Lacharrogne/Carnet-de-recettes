# Instructions de travail — Carnet de recettes 🍳

Ce fichier est lu automatiquement au début de chaque session. Il contient les
règles à respecter dans ce dépôt.

Contexte de l'écosystème : voir **`ARCHITECTURE.md`** dans le dépôt
[vitrine-carnet](https://github.com/Lacharrogne/vitrine-carnet) (socle Supabase
partagé, SSO, modèle d'abonnement, garde-fous communs).

---

## ⚠️ Règle n°1 — tenir la main courante

**Tout changement doit être consigné dans `CHANGELOG.md`, dans le même commit
que le changement lui-même.** Jamais après coup, jamais « plus tard ».

Cette main courante est la mémoire du projet : une session future (assistant ou
humain) n'aura pas le contexte de celle qui a fait le changement. Le message de
commit dit *ce qui* a changé ; le CHANGELOG dit *pourquoi*, et ce que ça
implique.

Format d'une entrée — ajouter en **haut** du fichier, sous la date du jour :

```markdown
## AAAA-MM-JJ

### Titre court de la modification (#numéro de PR)

- **Ce qui change** : la modification, en une ou deux phrases concrètes.
- **Pourquoi** : le problème constaté, ou la demande à l'origine.
- **À savoir** : conséquence, limite connue, ou piège à éviter ensuite.
  *(ligne facultative, mais précieuse)*
```

Règles d'écriture : en français, du point de vue de l'utilisateur quand c'est
possible, et **sans jamais mentionner un nom de modèle d'IA**.

---

## Garde-fous de ce dépôt

À respecter pour ne pas rouvrir des bugs déjà corrigés :

- **Textes sans « effet IA »** : phrases concrètes qui disent ce que fait
  l'appli. Pas de tiret long « — » dans les textes (virgule, deux-points,
  point ou parenthèses ; « — » reste admis seul pour une case vide). Pas de
  formules creuses (« en toute sérénité », « sans prise de tête », « en un
  clic », « la puissance de… sans la complexité », « enfin », « le même
  soin », « pensé pour… pas pour… », « transformer votre… »). Pas d'emoji
  ✨ ni d'icône `Sparkles` pour décorer un titre ou un bouton.
- **Aucun dialogue natif.** Zéro `window.confirm` / `prompt` / `alert` :
  utiliser le `DialogProvider` (`src/components/ui/DialogProvider.tsx`).
- **Grilles mobiles** : toujours des colonnes définies (`grid-cols-1`…), jamais
  un `grid` nu — sinon débordement horizontal et dézoom automatique sur mobile.
- **Stockage** : upsert + nettoyage ciblé, **jamais** « tout supprimer puis
  réinsérer » (ce motif a déjà causé des pertes de données).
- **Pas de colonne écrite sans migration** : un champ envoyé à Supabase doit
  exister en base.
- **PWA** : `beforeinstallprompt` se capte au chargement du module
  (`src/lib/installPrompt.ts`), jamais dans un `useEffect`.
- **Brouillons de formulaires** : conservés en `localStorage` (expiration 12 h).
- **Identité « Pop autocollant »** : couleurs, polices et ombres passent par
  les jetons de `src/index.css`, jamais de couleur en dur. Sur fond Tomate,
  texte encre ; texte tomate sur fond clair = `text-terracotta-deep`. Pas de
  dégradé ni de halo flou. Chloé : `public/chloe-buste.svg` (buste) et
  `public/favicon.svg` / `logo.png` (logo rond).
- **Prix** : la seule source de vérité est `src/config.ts` du dépôt
  **vitrine-carnet**. Ne jamais réintroduire de config de prix ici.

---

## Carte du code

- **Point d'entrée** : `src/main.tsx` (Auth → Entitlement → Visibilité des
  recettes → Favoris → Toasts → `DialogProvider`), routes dans `src/App.tsx`.
- **Contextes** : chaque contexte est découpé en trois fichiers —
  `xxx-context.ts` (définition), `XxxProvider.tsx` (état), `useXxx.ts` (hook).
- **Accès aux données** : `src/services/*` (une table ou un domaine par
  fichier). Le planning et l'historique se synchronisent par différences
  (`src/lib/syncDiff.ts`, `src/lib/cloudSync.ts`), jamais en remplaçant tout.
- **Logique pure et testée** : `src/lib/*` (courses, portions, nutrition,
  minuteurs d'étapes, import de texte, tri protéines, frigo…), tests à côté.
- **Lire un ingrédient** : `src/lib/foodWords.ts` (testé) : mots entiers, pluriels, accents, aliments composés (« pommes de terre », « lait de coco »). Régimes (`dietFilters.ts`), frigo, courses, nutrition, étapes et recettes proches passent par lui ; ne jamais chercher un aliment avec `includes`.
- **Régimes** : `src/lib/dietFilters.ts` (testé), trois états par ingrédient (`checkIngredient`) et par recette (`checkRecipe`). Une recette `check` ne se présente jamais comme compatible : la montrer à part, avec `describeToCheck`. `getRecipeDiets` ne dit vrai que sans réserve. Aliments bruts connus dans `src/data/knownFoods.ts` ; dans le doute, ne pas ajouter. Gluten ou lactose : afficher `ALLERGY_NOTICE`.
- **Frigo** : `src/lib/fridgeMatching.ts` (testé) compare l'aliment principal seulement, jamais un mot cité plus loin. Il lit les aliments comme les courses (`readTokens`, `isKnownFood`) et ajoute ses propres noms composés (`PRODUCTS`) : un produit à distinguer dans le frigo s'ajoute là, pas dans `foodWords.ts`, qui change aussi les rayons, les étapes et la nutrition.
- **Recherche et tri des recettes** : `src/lib/recipeFilter.ts` (testé), commun à Recettes, Mes recettes, Mes favoris, le planning et les recettes liées. Filtres de la page Recettes gardés dans l'adresse : `src/lib/catalogFilters.ts` (testé).
- **Onglets « Communauté / Mes recettes / Amis »** : règle dans `src/lib/recipeVisibility.ts` (testé), liste de l'onglet par `useShownRecipes` (Recettes et accueil). Tout compteur part de `shownRecipes`, jamais de `recipes`, qui contient aussi les recettes privées.
- **Conditions acceptées** : toute création de compte joint `acceptedTerms()` (`src/lib/terms.ts`, identique dans les 4 dépôts), derrière la case `components/ui/TermsCheckbox.tsx` (identique dans les 3 carnets). Sans elle, la base refuse le compte (migration 0039).
- **Découvrir** (`/social`, sans compte) : `src/pages/DiscoverPage.tsx`, règles dans `src/lib/discover.ts` (testé) : seuls les auteurs d'une recette `published` y figurent. Pseudo et présentation d'une autre personne : toujours par `publicName` / `publicBio` (jamais d'adresse e-mail), déjà appliqués par `getProfilesByUserIds`. « Mes relations » : `components/social/RelationsSection.tsx`, masqué s'il est vide.
- **Page ou geste réservé** : jamais de renvoi sec vers `/auth`. Une page passe par `ProtectedRoute` / `PremiumRoute`, un geste par `askAccount(raison, page)` ; phrases dans `src/lib/accountReasons.ts` (testé), écran `components/AccountNeeded.tsx`, retour après connexion dans `src/lib/returnPath.ts` (testé, refuse toute adresse hors du carnet ; ces deux derniers fichiers sont identiques dans le sport).
- **Mipops** (Chef, Miam, Bip) : toujours par `src/components/Mipop.tsx` ou la propriété `mipop` d'`EmptyState`, fichiers et dimensions dans `src/data/mipops.json`, dessins dans `public/mipops/` (ne jamais les modifier). Un seul par écran, jamais dans une liste remplie, un formulaire ou près d'un paiement, et jamais à la place de Chloé. `Mipop.tsx` et `src/lib/mipops.ts` sont identiques dans les 4 dépôts.
- **Webhook de paiement** : uniquement dans le dépôt vitrine-carnet. Ne pas en remettre une copie ici.
- **Graphiques** : composants SVG/HTML maison dans `src/components/charts/` (couleurs et catégories dans `chartColors.ts`, bulle `ChartTooltip`), données calculées dans `src/lib/chartData.ts` (testé). N'ajouter un graphique que s'il aide à décider.
- **Recettes mises en avant** : `src/lib/recipeRatings.ts` (testé) : `pickFeatured` et `ratingsFromOthers` (sans la note de l'auteur, 3 avis au moins).
- **Avant de partager** : `src/lib/publishChecks.ts` (testé), remarques jamais bloquantes : ingrédient absent, unité oubliée (`missingUnits`), étiquette contredite (`tagWarnings`, seuils `QUICK_MAX_MINUTES` et `HEALTHY_MAX_KCAL`). N'ajouter aux listes qu'un aliment sans double sens.
- **Unités à l'écran** : `displayUnits` (`src/lib/displayUnits.ts`, testé) au moment d'afficher seulement, jamais avant un enregistrement ou une comparaison. Demies, tiers et quarts de la liste de courses : `displayFractions`, même règle. Quantité à acheter (« 1 oignon (il en faut 1/2) », 133 g → 140 g) : `src/lib/purchaseRounding.ts` (testé), sur le total d'une ligne venue d'une recette, même règle ; un article tapé à la main n'est jamais arrondi.
- **Pages lourdes** : `RecipeDetailsPage` (blocs dans `src/components/recipes/` : `RecipeHero`, `RecipeQuickActions`, `RecipeIngredientsAndSteps`, `GuidedCookingMode`),
  `MealPlannerPage`, `ShoppingListPage`, `RecipesPage`.
- **Curseurs** : `src/components/ui/PopSlider.tsx` (valeur exacte au clavier, crans au doigt), calculs dans `src/lib/sliderValues.ts` (testé). Même composant dans le budget, aux couleurs près.
- **Minuteurs du mode cuisine** : plusieurs à la fois, logique pure dans `src/lib/cookingTimers.ts` (heures de fin, jamais de compteur, testé), état dans `src/lib/useCookingTimers.ts`, affichage dans `src/components/recipes/CookingTimers.tsx`.
- **Recette en cours** : `src/lib/cookingSession.ts` (testé) garde étape, ingrédients prêts et minuteurs sur l'appareil ; écrit par `RecipeDetailsPage`, repris par `src/components/recipes/CookingResumeBar.tsx` (barre visible sur les autres pages, monté dans `App.tsx`). Après une modification (`state.isJustEdited`), la fiche s'affiche et la cuisson attend (`isCookingPaused`). Recette supprimée ou plus accessible : `forgetCookingSession`, appelé aussi par la barre, qui vérifie la recette à chaque page (`getStepCount`) ; un échec de lecture ne prouve rien et n'efface rien. Étapes retirées : `fitSession`.
- **Synchronisation hors ligne** : `src/lib/accountSync.ts` (testé, identique dans le sport) envoie les différences avec le dernier état confirmé, gardé sur l'appareil. `cloudSync.ts` ne fait que le brancher au planning et à l'historique.
- **Sans réseau** : `src/lib/offlineAccess.ts` (testé, identique dans le budget) donne la personne connectée même si la session a expiré (`getStoredUser()`, jamais `supabase.auth.getUser()`), bloque les lectures anonymes et garde une copie des lectures pour les tables listées dans `supabase.ts`. Ne jamais y ajouter une table dont la lecture sert à calculer une écriture (planning, historique, liste de courses). État du réseau : `src/lib/networkState.ts`, bandeau `OfflineNotice.tsx`, pages préparées par `src/lib/offlineReady.ts`, déconnexion par `src/lib/leaveAccount.ts`.
- **Recettes privées, pour les amis ou partagées** : choix dans `RecipePrivacyChoice.tsx`, privée par défaut. En base, privée = `status` `draft` (lisible par l'auteur seul, migration 0025), amis = `draft` + `shared_with_friends` (migration 0036). Lire et écrire par `readStatus` / `statusColumns` (`src/lib/recipeStatus.ts`, testé) : tout autre `status` est public. Lire avec `getRecipesWithMine` (partagées + celles des amis + les siennes) ; `getRecipes` seulement pour ce qui est public.
- **Aperçu d'un lien de recette** : `api/recipe-preview.ts` (fonction Vercel, réservée aux robots des messageries par la règle `has` de `vercel.json`), page écrite par `src/lib/recipePreview.ts` (testé). Imports avec `.js` dans ces deux fichiers. Ne lire que les recettes `published`, ne rien mettre en cache.
- **Photos de recettes** : une copie partage la photo de l'originale. Pour en effacer une, toujours `releaseRecipeImage` (`src/services/recipes.ts`), qui garde le fichier tant qu'une recette l'affiche.
- **Identifiants lus dans une adresse** : `isUuid` et `isRowId` de `src/lib/linkIds.ts` (testé) avant toute lecture en base ; un lien abîmé affiche « introuvable », il ne signale pas d'erreur.
- **Afficher une donnée gardée sur l'appareil** : `useStoredValue` (`src/lib/useStoredValue.ts`, identique dans les recettes et le sport), jamais `useState` + `addEventListener` : un changement arrivé pendant l'ouverture passerait inaperçu, et l'enregistrement suivant effacerait le reste.
- **Listes longues** : Supabase rend au plus 1 000 lignes par lecture, sans prévenir. Toute liste qui grandit avec le temps se lit avec `readAllRows` (`src/lib/readAllRows.ts`, testé, identique dans les 3 carnets), triée sur une colonne unique en dernier.
- **Liste de courses** : toujours par `shoppingList` (`src/lib/shoppingSync.ts`, moteur `src/lib/offlineList.ts` testé) : écran changé tout de suite, envoi ensuite. Un identifiant négatif est provisoire. Article remis par « Annuler » : `restoreShoppingItem`.
- **Articles habituels** : `src/lib/shoppingHabits.ts` (testé), affichés par `components/shopping/UsualItems.tsx`. Gardés sur l'appareil par personne, effacés par `leaveAccount`.
- **Courses du planning** : toujours par `syncPlannedRecipes` (`src/services/shoppingList.ts`), avec les portions de `plannedServings` (`src/lib/tableSize.ts`, total des repas prévus). Calcul des lignes à ajouter ou à enlever dans `src/lib/recipeShopping.ts` (testé). `addRecipeIngredientsToShoppingList` reste pour un ingrédient ajouté à la main et le frigo.
- **Recette modifiée ou supprimée** : `followEditedRecipe` après l'enregistrement, `prepareRecipeRemoval` **avant** la suppression (la base efface `recipe_id` sur les lignes). Règles dans `followRecipeEdit` (`src/lib/recipeShopping.ts`, testé) : une ligne cochée ne bouge jamais (repas retiré du planning : elle reste, sans `recipe_id`), une ligne sans `recipe_id` est un article tapé à la main. Texte de la fenêtre : `src/lib/recipeDeletion.ts` (testé).
- **Nombre de personnes d'un repas** : toujours `mealPeople` / `peopleOf` (`src/lib/tableSize.ts`, testé) : celui choisi sur la fiche, sinon « À table », sinon celui de la recette ; jamais `recipe.servings` pour un repas prévu. Poser ou vider un repas : `placeRecipe` (`weeklyPlanner.ts`), qui oublie l'ancien nombre. Il est gardé dans `meal_plan_entries.people` (migration 0037 ; sans elle, sur l'appareil seulement). Coûts de `getRecipeNutrition` non arrondis : arrondir par `formatEuro`, à l'affichage.
- **Jour de la semaine** : `dayKeyOf`, `daysFrom` (`src/lib/weeklyPlanner.ts`, testés) et `useToday` dans un composant ; jamais un jour par défaut en dur.
- **Remplir la semaine** : `generateWeeklyPlan` (`src/lib/weeklyPlanGenerator.ts`, testé lundi, jeudi et dimanche). Il ne touche qu'aux `days` demandés (à partir d'aujourd'hui, les jours passés après une question), et les repas gardés comptent dans « Éviter les répétitions ». « Compléter en répétant des plats » ne remplit que les cases vides (`keepMeals`), jamais deux fois le même plat dans une journée.
- **Liste partagée** : règles pures dans `src/lib/listSharing.ts` (testé), état et invitation reçue dans `src/lib/shoppingShares.ts`, cartes `components/shopping/ShareListCard.tsx` et `JoinListCard.tsx`. Il n'y a qu'une liste commune, celle du propriétaire : pour lire ou effacer dans `shopping_list_items`, filtrer sur `currentListOwner(userId)`, jamais sur `userId`.
- **Passerelles** : `src/lib/budgetLink.ts` envoie les courses vers le budget
  (lien prérempli) ; `?tri=proteines&source=sport` vient du sport.
- **Retour dans l'appli** : `src/lib/onReturn.ts` relit le compte après 30 s d'absence, sans toucher à une saisie en cours. Code identique dans les 3 carnets.
- **Rappels du jour** : `src/lib/reminders.ts` (réglage, une fois par jour) + `src/components/playful/DailyReminder.tsx`, alimentés par `src/lib/kitchenReminders.ts` sur la page d'accueil. Rappel affiché dans l'app.
- **Notifications** : `src/lib/push.ts` (testé), `components/playful/PushCard.tsx` et `public/push-sw.js`, identiques dans les 3 carnets. Le choix reste sur l'appareil ; ce qui est envoyé est décidé par la base (`push_messages_due`, migration 0033) et envoyé par la fonction `send-push` (dépôt vitrine-carnet). Toute déconnexion passe d'abord par `pausePush`.
- **Style commun** : `src/pop.css` (`pop-hero`, `pop-title`, `pop-eyebrow`, `pop-card`, `pop-tile`, `pop-stat`, `pop-mini`, `pop-btn*`, `pop-field`, `pop-choice`, `pop-menu*`, `pop-tabbar`), couleurs du carnet dans `--brand*` (`src/index.css`). Utiliser ces classes avant d'écrire un nouveau style de carte, de bouton ou de champ. Composants : `ui/StatCard.tsx`, `ui/PopDropdown.tsx`, `ui/NavDrawer.tsx`, barre d'onglets `BottomNav.tsx`. `pop.css` et les trois composants `ui/` sont identiques dans les 3 carnets : une modification se reporte partout.
- **Titre de l'onglet** : une page ne touche jamais `document.title`. Son titre s'ajoute à `src/lib/pageTitles.ts`, le nom de ce qu'elle montre passe par `useTitleName` (`src/lib/pageTitle.ts`, testé, identique dans les 3 carnets). Jamais de montant, de pseudo ni de donnée personnelle. Toute nouvelle page s'ajoute aussi à `e2e/titres.spec.ts`.
- **Nouvelle page** : l'ajouter à `App.tsx` **et** à `vercel.json`, sinon elle répond 404 au rechargement (`src/lib/siteRoutes.test.ts` le vérifie). Adresse inconnue : `public/404.html` (même modèle dans les 4 dépôts, aux couleurs près), et `NotFoundPage.tsx` dans l'appli.
- **Erreurs signalées** : `src/lib/errorReporting.ts` envoie les plantages et les `console.error` à la console d'administration ; `isExpected` (`errorThrottle.ts`, testé, identique dans les 4 dépôts) écarte les situations normales. Page absente après une mise en ligne : `src/lib/chunkReload.ts`, appelé par `ErrorBoundary`. Dans `vercel.json`, ne pas renvoyer `/assets/` vers `index.html`.
- **Animations ludiques** : `src/lib/playful.ts` (`data-burst`, `burstAtCenter`, `celebrate`, réglage local) et `src/components/playful/` (`ChloeBust`, `ChloePeek`, `PlayfulToggle`, `CelebrationHost` monté dans `main.tsx`). Code identique dans les 4 dépôts : une modification se reporte partout.
- **Fenêtres** : toujours par `useDialogs()` ou `ui/Modal.tsx`, sinon par `src/components/ui/DialogShell.tsx` (nom lu, focus gardé puis rendu, Échap ; code dans `src/hooks/useDialogA11y.ts`, les deux identiques dans les 3 carnets). Ne jamais écrire un `role="dialog"` bloquant à la main ; l'élément le moins risqué porte `data-dialog-focus`. Test clavier : `expectKeyboardDialog` (`e2e/fakeAccount.ts`).
- **Gestes importants** : `e2e/courses.spec.ts` rejoue dans un navigateur ce qui ne doit jamais casser (`npm run e2e`, contrôle « Gestes importants » sur GitHub, captures jointes en cas d'échec). `e2e/fakeAccount.ts` (fausse base en mémoire, coupure du réseau), `e2e/vite.preview.ts`, `playwright.config.ts` et `tsconfig.e2e.json` sont identiques dans les 3 carnets. Un geste corrigé après un bug mérite son test ici ; vérifier qu'il échoue quand on casse le code.

## Méthode de travail

1. Développer sur une branche, jamais directement sur `main`.
2. **Vérifier que ça compile** avant de proposer quoi que ce soit :
   ```bash
   VITE_SUPABASE_URL="https://demo.supabase.co" VITE_SUPABASE_ANON_KEY="demo" npm run build
   ```
   Puis rejouer les gestes importants : `npx playwright install chromium` (une fois), `npm run e2e`.
3. Mettre à jour `CHANGELOG.md` **dans le même commit**.
4. Ouvrir une PR, puis **vérifier chaque merge un par un** (ne pas supposer
   qu'un lot de PR est passé — cette erreur a déjà été commise).

## État connu

Les problèmes identifiés et non encore corrigés sont suivis dans les **issues
GitHub** de ce dépôt, et récapitulés dans le tableau de bord
[vitrine-carnet#10](https://github.com/Lacharrogne/vitrine-carnet/issues/10).
Consulter les issues ouvertes avant de proposer des améliorations : le socle
(SSO, paiement, entitlement) est **déjà construit et fonctionne**.
