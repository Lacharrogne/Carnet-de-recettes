# Journal des changements — Carnet de recettes 🍳

Main courante du carnet : **ce qui a été fait, quand, et pourquoi**.
Ordre antéchronologique (le plus récent en haut).

> Chaque modification est consignée ici **dans le même commit** que le
> changement. Voir `CLAUDE.md` pour le format et la règle.
>
> Ce journal démarre le 2026-08-22 ; l'historique antérieur est dans `git log`.

---

## 2027-01-02

### Le bandeau « Reprendre » ne propose plus une recette disparue (#131)

- **Ce qui change** : supprimer une recette efface sa cuisson en cours et ses minuteurs. Si elle a été supprimée ailleurs ou n'est plus accessible, le bandeau disparaît et dit une seule fois « Cette recette n'est plus disponible ». Si des étapes ont été retirées, on reprend à la dernière qui existe. Une recette marquée comme cuisinée ne fait plus revenir le bandeau.
- **Pourquoi** : le bandeau proposait de reprendre une recette supprimée, et menait à une page « n'existe pas ».
- **À savoir** : le bandeau vérifie la recette à chaque changement de page. Sans réseau, rien n'est effacé. Marquer une recette comme cuisinée depuis sa fiche arrête aussi ses minuteurs, comme « Terminer la recette ».

## 2027-01-01

### La liste de courses arrondit ce qu'il faut acheter (#130)

- **Ce qui change** : pour ce que demandent les recettes, ce qui s'achète entier passe à l'unité supérieure (« 1 oignon (il en faut 1/2) ») ; les poids et volumes montent aux 5 suivants sous 100, aux 10 jusqu'à 1 kg ou 1 l, puis aux 50. Cuillères, pincées, gousses et doses (« 1/2 jus de citron ») ne changent pas.
- **Pourquoi** : on n'achète ni un demi-oignon ni 133 g de farine. Règle validée avant d'être appliquée.
- **À savoir** : l'arrondi porte sur le total de la ligne et ne change rien en base. Restent exacts : un article tapé à la main, moins de 10 g ou 10 ml, et les multiples de 25 (125 g de mozzarella).

### « Vos habituels » écrit aussi « 1/2 oignon » (#129)

- **Ce qui change** : les articles habituels de la liste de courses s'affichent avec la même fraction que la liste.
- **Pourquoi** : la vérification en ligne montrait encore « + 0,5 oignon » sous le champ d'ajout.

### Une recette modifiée en pleine cuisson revient à sa fiche (#128)

- **Ce qui change** : après l'enregistrement, la fiche s'affiche avec un bouton « Étape 2 sur 5 · revenir en cuisine » qui reprend au même endroit.
- **Pourquoi** : le mode cuisine s'ouvrait en plein écran dès l'enregistrement : impossible de relire la recette corrigée.
- **À savoir** : ouvrir la recette depuis la barre « Reprendre », ou recharger la page, ramène toujours directement en cuisine.

### Retirer un article ne demande plus confirmation (#128)

- **Ce qui change** : l'article part tout de suite et un message « Article retiré » propose « Annuler » pendant 8 secondes. « Vider la liste » et « Supprimer les cochés » demandent toujours.
- **Pourquoi** : une question à chaque article ralentissait le tri de la liste.
- **À savoir** : « Annuler » crée une nouvelle ligne avec le même texte, la même recette et la même coche, à la même place (`restoreShoppingItem`). `showToast` accepte maintenant une action.

### Un article à acheter montre un rond vide (#128)

- **Ce qui change** : sur la liste de courses, le bouton à gauche d'un article pas encore pris est un rond vide.
- **Pourquoi** : il montrait déjà une coche : on pouvait croire l'article pris.

### « 1 ligne », « 1 rayon » : le singulier est accordé (#128)

- **Ce qui change** : les trois compteurs de la liste de courses, à l'écran et à l'impression, s'accordent avec leur nombre.
- **Pourquoi** : avec un seul article, la page écrivait « 1 lignes » et « 1 rayons ».

### La liste de courses écrit « 1/2 oignon » (#128)

- **Ce qui change** : « 0,5 oignon » s'affiche « 1/2 oignon », « 1,5 citron » s'affiche « 1 1/2 citron ». Les poids et les volumes restent en décimales (« 1,5 kg »).
- **Pourquoi** : personne n'écrit « 0,5 oignon » sur une liste de courses.
- **À savoir** : pour l'affichage seulement : le texte enregistré ne change pas, il sert à reconnaître les articles d'une recette. Aucune quantité n'est arrondie.

### Le planning commence aujourd'hui, et un plat n'y revient qu'une fois (#127)

- **Ce qui change** : sur une fiche recette, le jour proposé est le jour même. Dans le planning, le jour même est entouré et porte « Aujourd'hui ». « Remplir la semaine » commence aujourd'hui et demande avant de remplir aussi les jours passés. Avec « Éviter les répétitions », une recette n'apparaît qu'une fois dans la semaine ; s'il en manque, les cases restent vides et « Compléter en répétant des plats » les remplit.
- **Pourquoi** : le jour proposé était toujours lundi, le remplissage commençait par des jours déjà passés, et le même plat était placé trois déjeuners de suite.
- **À savoir** : les repas gardés des jours passés comptent, et une copie portant le même nom compte comme le même plat. L'option vaut aussi pour les petits déjeuners, goûters et desserts. Sans l'option, un plat revient trois fois au plus, comme avant. Compléter ne change aucun repas déjà posé, garde les régimes choisis et ne sert jamais deux fois le même plat dans une journée. L'avertissement sur les allergies et la liste des recettes à vérifier n'ont pas changé.

### Une recette enregistrée ne revient plus dans le formulaire suivant (#126)

- **Ce qui change** : la sauvegarde automatique de la saisie s'arrête pendant l'enregistrement.
- **Pourquoi** : si la sauvegarde automatique tombait juste entre l'effacement de la saisie et la fermeture du formulaire, la saisie était réécrite (rare, vu une fois dans les essais). « Ajouter une recette » s'ouvrait alors avec la recette d'avant, et le choix « Partagée » encore coché.
- **À savoir** : après un enregistrement raté, la saisie est de nouveau gardée.

### Chaque page a son titre d'onglet (#126)

- **Ce qui change** : l'onglet dit « Nom de la page · Carnet de recettes » partout, avec le nom de la recette ou de la collection quand il y en a une (« Modifier « Risotto » » pour la modification).
- **Pourquoi** : sept pages gardaient « Carnet de recettes », et une fiche quittée remettait le titre d'avant.
- **À savoir** : Les titres sont dans `src/lib/pageTitles.ts`, écrits par `src/lib/pageTitle.ts` (identique dans les 3 carnets). Un nom qui contient un montant, une adresse e-mail ou un téléphone est remplacé par le titre général. `e2e/titres.spec.ts` parcourt toutes les pages, retour arrière compris, et échoue si une page de `App.tsx` y manque. Le profil d'une autre personne dit « Profil public », jamais son pseudo.

### Nouvelle version des conditions envoyée à l'inscription (#125)

- **Ce qui change** : un nouveau compte accepte la version du 1er janvier 2027 (`TERMS_VERSION`).
- **Pourquoi** : la politique de confidentialité cite maintenant la formule de calcul des calories, facultative, du Carnet de sport (vitrine-carnet #82).
- **À savoir** : rien à faire pour les comptes existants. `src/lib/terms.ts` est identique dans les 4 dépôts.

### « Mes relations » : « Abonnements » tient sur une ligne au téléphone (#124)

- **Ce qui change** : les trois intitulés (Amis, Abonnés, Abonnements) sont un peu plus petits sur téléphone.
- **Pourquoi** : à 375 px, « Abonnements » se coupait avant son « s ».

### « Découvrir » montre des recettes et leurs auteurs, même sans compte (#123)

- **Ce qui change** : la page affiche les six dernières recettes partagées, puis les auteurs avec un bouton « Voir le profil ». « Mes relations » passe en dessous et disparaît si les trois listes sont vides. Sous six recettes ou trois auteurs, un bloc propose « Partager une de mes recettes ». Un visiteur voit la même page, sans les relations.
- **Pourquoi** : le lien « Découvrir » du pied de page menait à « Mes relations », vide pour presque tout le monde et réservée aux personnes connectées.
- **À savoir** : seuls les auteurs d'une recette partagée avec tout le monde apparaissent. Les relations restent toutes visibles, même sans recette partagée, car la personne est seule à les voir et doit pouvoir se désabonner. Un pseudo qui contient une adresse e-mail devient « Un gourmand », ici et sur les fiches, et une présentation qui en contient une est masquée. « Mes relations » du menu descend au bloc ; sans relation, il ouvre le haut de Découvrir. « S'abonner » sans compte mène maintenant à l'écran de création du carnet.

### Les fenêtres s'utilisent entièrement au clavier (#122)

- **Ce qui change** : chaque fenêtre (confirmations, choix d'une recette du planning, recette au hasard, cadrage de photo, mode cuisine, menu du téléphone, console d'administration) s'ouvre avec le focus à l'intérieur, sur « Annuler » ou « Fermer » (ou sur le champ à remplir), garde Tab à l'intérieur, se ferme avec Échap et rend le focus au bouton d'origine. Son titre est lu par les lecteurs d'écran. Toutes passent par `components/ui/DialogShell.tsx`.
- **Pourquoi** : sur « Vider la liste » et « Vider le planning », le focus restait sur le bouton situé derrière la fenêtre.
- **À savoir** : si le bouton d'origine disparaît (ligne supprimée, liste vidée), le focus va sur le titre de la page, sans faire défiler. Il attend la réponse de la base, et s'arrête dès que la personne touche l'écran ou le clavier. Le fond grisé ferme toujours la fenêtre à la souris, mais n'est plus un bouton au clavier.
  Échap quitte aussi le mode cuisine ; la recette en cours reste gardée et se reprend par la barre habituelle.

### Avant de partager : étiquette « Healthy » au-delà de 700 kcal par personne (#121)

- **Ce qui change** : au moment de partager une recette étiquetée « Healthy », le carnet prévient si elle compte plus de 700 kcal par personne. On peut toujours enregistrer.
- **Pourquoi** : une recette partagée portait « Healthy » pour environ 1 108 kcal par personne. Le seuil, validé le jour même, vaut environ un tiers des 2 000 kcal d'une journée.
- **À savoir** : les calories sont une estimation, et un aliment non reconnu compte pour zéro. Le seuil (`HEALTHY_MAX_KCAL`) est pensé pour un repas, donc large pour un goûter.

### Avant de partager : unité oubliée et étiquette « Rapide » trop longue (#120)

- **Ce qui change** : au moment de partager, le carnet signale une quantité sans unité (« 80 de beurre : voulez-vous dire 80 g ? ») et une recette étiquetée « Rapide » qui demande plus de 30 minutes, préparation et cuisson comprises. On peut toujours enregistrer.
- **Pourquoi** : des recettes partagées portent « 80 de beurre », ou « Rapide » pour 55 minutes, et rien ne prévenait la personne.
- **À savoir** : pour un liquide, les deux unités sont proposées (ml ou cl). En dessous de 10, rien n'est signalé. Le contrôle de « Healthy » selon les calories est écrit et testé, mais éteint (`HEALTHY_MAX_KCAL` à `null`) : son seuil reste à valider. Aucune recette en base n'a été modifiée.

## 2026-12-31

### « Communauté » ne montre plus que les recettes partagées, compteurs compris (#119)

- **Ce qui change** : dans Recettes, « Communauté » ne contient que les recettes partagées avec tous. « Mes recettes » contient toutes celles de la personne. Les compteurs des familles, « Voir toutes les recettes » et les familles de l'accueil suivent l'onglet choisi. Dans « Communauté », si une de ses recettes non partagées correspond à la recherche, une ligne le dit et mène à « Mes recettes ».
- **Pourquoi** : l'onglet affichait tout ce que la personne avait le droit de lire, donc ses recettes privées et celles réservées par ses amis. On pouvait croire sa recette privée visible par tous. Elle ne l'était pas : seule la personne la voyait.
- **À savoir** : une recette réservée aux amis se trouve dans « Amis ». La règle est dans `useShownRecipes`. L'accès lui-même est décidé par la base et testé dans vitrine-carnet (#79).

### Nouvelle version des conditions envoyée à l'inscription (#118)

- **Ce qui change** : l'inscription envoie la version `2026-12-31` au lieu de `2026-12-29`.
- **Pourquoi** : la politique de confidentialité de lescarnets.app a changé ce jour-là (vitrine-carnet #78) : elle cite la date et la version des conditions acceptées.

### Conditions à accepter à l'inscription, et une page réservée dit pourquoi (#117)

- **Ce qui change** : créer un compte demande de cocher « J'accepte les conditions d'utilisation et la politique de confidentialité » ; la version acceptée part avec l'inscription. Le champ du mot de passe indique « Minimum 6 caractères ». Un visiteur qui ouvre une page réservée (planning, courses, frigo, favoris, collections, profil…) ou fait un geste réservé (favori, note, avis, copie) voit pourquoi il faut un compte, avec deux boutons identiques : « Créer mon carnet » et « J'ai déjà un compte ». Après connexion, il revient où il était. Exemple de pseudo : « Ex : Julie, Cuisine du dimanche... ».
- **Pourquoi** : le formulaire ne mentionnait pas les conditions, contrairement à celui de lescarnets.app, et un visiteur arrivait sur « Heureux de vous revoir ! » sans explication.
- **À savoir** : la version vit dans `src/lib/terms.ts`, identique dans les 4 dépôts. La base note la date et refuse un compte sans acceptation une fois la migration `0039` (vitrine-carnet) passée. Les comptes créés avant n'ont pas d'acceptation enregistrée. Si l'e-mail de confirmation est ouvert sur un autre appareil, la connexion se fait sans retour à la page demandée.

## 2026-12-29

### Miam sur la liste finie, les favoris vides et le frigo sans résultat (#116)

- **Ce qui change** : Miam fête la liste de courses quand tout est coché (« Tout est dans le panier. »), présente les favoris tant qu'il n'y en a pas, et accompagne le frigo qui ne trouve aucune recette.
- **Pourquoi** : suite de l'arrivée des Mipops, sur les écrans vides restants.
- **À savoir** : la recherche sans résultat dans les favoris garde sa loupe, et le conseil du frigo n'a pas changé : une seule correspondance suffit, retirer un ingrédient n'aiderait donc pas.

### Chef, Miam et Bip accueillent les écrans vides (#115)

- **Ce qui change** : un Mipop remplace l'emoji quand « Mes recettes » ou la liste de courses est vide. Dans le planning, Bip explique par où commencer tant qu'aucun repas n'est prévu ; sa carte disparaît au premier repas.
- **Pourquoi** : ces personnages jouent déjà dans les vidéos des Carnets, et un écran vide doit donner envie de commencer.
- **À savoir** : les dessins de `public/mipops/` ne se modifient pas, et seul le trio de ce carnet y est. `offlineReady.ts` les garde d'avance pour les écrans ouverts sans réseau. Chloé reste la mascotte principale.

### Retirer un repas garde les articles déjà cochés (#114)

- **Ce qui change** : quand on retire un repas du planning, qu'on le remplace ou qu'on vide la semaine, les articles cochés restent dans la liste de courses. Seuls ceux qui restaient à acheter partent.
- **Pourquoi** : demande, pour suivre la même règle que la recette modifiée ou supprimée : une ligne cochée est un achat déjà fait.
- **À savoir** : la ligne cochée perd le numéro de la recette et devient un article ordinaire. Sinon, reprévoir la recette la semaine suivante la compterait comme déjà achetée. En contrepartie, retirer un repas puis le remettre aussitôt redemande tous ses ingrédients, comme avant.

### La liste de courses suit une recette modifiée ou supprimée (#113)

- **Ce qui change** : modifier une recette prévue corrige ses lignes dans la liste de courses ; la supprimer les retire, avec ses repas. Les lignes d'une autre recette et les articles tapés à la main ne bougent pas. Une ligne cochée n'est jamais touchée : seul ce qui manque est ajouté (10 g pris, 15 g prévus : « 5 g »). Même règle dans une liste partagée, où chacun garde ses portions. La fenêtre de suppression dit que l'action est définitive et cite les repas concernés.
- **Pourquoi** : seul un changement du planning recalculait la liste. Une recette passée de 20 à 40 g de beurre laissait 10 g dans la liste, et une recette supprimée y laissait ses ingrédients.
- **À savoir** : chaque ligne porte le numéro de sa recette, que la base efface quand la recette est supprimée. Les lignes sont donc lues avant et retirées après. Celles restées de suppressions plus anciennes ressemblent à des articles tapés à la main : elles s'enlèvent à la main. Un ingrédient ajouté depuis une fiche ou le frigo suit aussi sa recette. Si quelqu'un a prévu votre recette dans sa propre liste, non partagée, elle n'est pas corrigée.

### Planning : « 1 jour », et un total de 14 expliqué (#112)

- **Ce qui change** : la progression écrit « 1 sur 14 déjeuners et dîners » au lieu de « 1/14 repas ». Les cases s'accordent : « 1 jour », « 2 jours », « 1 recette prévue ». Même chose sur la feuille imprimée et après une semaine générée.
- **Pourquoi** : on lisait « 1 jours », et rien ne disait d'où venait le 14. Un goûter donnait « 1/14 repas » à côté de « 2 repas ».
- **À savoir** : le calcul était juste, un goûter ou un dessert ne comptait pas dans les 14. Il est maintenant dans `countPlanned` (`src/lib/weeklyPlanner.ts`), testé. La case « recettes prévues » compte tous les moments de la journée.

### Frigo : seul l'ingrédient principal compte (#111)

- **Ce qui change** : « Vous avez déjà » compare l'ingrédient principal, plus un mot trouvé n'importe où. Lait concentré, lait de coco, pâte feuilletée, crème de marrons, beurre de cacahuète, vinaigre de cidre et sucre glace sont des produits à part. Pluriels, accents, « lait demi-écrémé » et « oignon rouge » restent reconnus. La page précise que les quantités disponibles ne sont pas vérifiées.
- **Pourquoi** : avec « lait » et « beurre » au frigo, la page donnait pour déjà présents le lait concentré de la citronade et la pâte feuilletée pur beurre de la tourte.
- **À savoir** : la lecture des ingrédients est celle de la liste de courses, dont le comportement ne change pas. Un nom précis au frigo suffit pour un nom général (« vinaigre » avec du vinaigre de cidre), pas l'inverse pour le vinaigre, le sirop, la sauce, le sucre glace et les farines spéciales.

### Coût total et planning suivent le nombre de personnes (#110)

- **Ce qui change** : sur la fiche, le coût total est calculé pour le nombre de personnes affiché ; les calories et le coût par personne ne bougent pas. Le nombre choisi en ajoutant une recette au planning est gardé avec le repas : il s'affiche dans le planning, à l'impression et en rouvrant la fiche, et sert à la liste de courses. Changer « À table » remplace le nombre de tous les repas prévus. Le bilan de la semaine donne aussi le coût pour toutes les personnes prévues.
- **Pourquoi** : à 4 personnes, le coût restait celui de 2 et le planning affichait « 2 pers. » alors que la liste de courses était bien pour 4. Ce nombre n'était enregistré nulle part : au changement suivant, la liste revenait à 2.
- **À savoir** : les coûts ne sont plus arrondis avant l'affichage, donc 4 fois un montant affiché peut différer d'un centime du total. La migration `0037` (dépôt vitrine-carnet) garde le nombre dans le compte ; sans elle, il reste sur l'appareil et part dès qu'elle est passée. Le lien vers le budget envoie le montant du ticket tapé par la personne, jamais une estimation : aucun nombre de personnes n'y entre.

### Régimes : un groupe « À vérifier » pour les ingrédients incertains (#109)

- **Ce qui change** : chaque ingrédient est compatible, incompatible ou à vérifier. Une recette avec un ingrédient à vérifier (saucisse, charcuterie, bouillon, sauce, plat préparé, aliment non reconnu) ne sort plus parmi les recettes qui conviennent : elle est dans un groupe « À vérifier » qui cite l'ingrédient. Avec « Sans gluten » ou « Sans lactose », un avertissement rappelle de lire les étiquettes. « Remplir la semaine » n'utilise jamais ces recettes et dit lesquelles ont été laissées de côté.
- **Pourquoi** : « Lentilles saucisses » était donnée sans gluten et sans lactose malgré ses saucisses de Toulouse et son cube de bouillon.
- **À savoir** : la règle vaut aussi pour « Végétarien », « Vegan », la famille « Vegan & Végétarien » et la recherche « sans gluten ». Un aliment brut oublié se range « à vérifier » : l'ajouter à `src/data/knownFoods.ts`. Moutarde et levure chimique sont à vérifier pour le gluten, chocolat et pâtes à tarte du commerce pour le lactose.

## 2026-12-28

### Notifications et rappel d'essai : une seule version des textes (#108)

- **Ce qui change** : l'option `tutoiement` de `PushCard` et de `buildTrialReminder` est retirée. Rien ne change à l'écran, ce carnet vouvoyait déjà.
- **Pourquoi** : elle ne servait qu'au Carnet de sport, qui passe au vouvoiement.
- **À savoir** : ces deux fichiers restent identiques dans les 3 carnets.

### Page « Cette page n'existe pas » (#107)

- **Ce qui change** : une adresse inconnue affiche une page avec Chloé, un retour à l'accueil et des liens vers les trois carnets, avec un vrai code 404.
- **Pourquoi** : une adresse inconnue répondait comme une page normale (code 200). Les moteurs de recherche pouvaient garder de fausses pages.
- **À savoir** : `vercel.json` cite maintenant chaque page. Une nouvelle page de `App.tsx` doit y être ajoutée, sinon elle répond 404 au rechargement ; `src/lib/siteRoutes.test.ts` le vérifie. `/rejoindre/:code` y figure aussi : le code est lu avant l'affichage des pages.

### Exemple de pseudo fictif (#106)

- **Ce qui change** : le champ Pseudo du profil montre « Exemple : Julie, Cuisine du dimanche... ».
- **Pourquoi** : l'ancien exemple reprenait de vrais noms.
- **À savoir** : aucun exemple de formulaire ne doit contenir d'information personnelle.

### Partager une recette seulement avec ses amis (#105)

- **Ce qui change** : une recette peut être « Privée », « Amis » ou « Partagée ». « Amis » : les personnes que vous suivez et qui vous suivent. Le formulaire dit qui la verra, et « Copier » ou « Partager » sur une recette privée demande avec qui.
- **Pourquoi** : demandé. Il fallait choisir entre personne et tout le monde.
- **À savoir** : demande la migration 0036 (dépôt vitrine-carnet), à exécuter **avant** la mise en ligne. En base, « amis » est une recette `draft` avec `shared_with_friends` : ne jamais écrire un autre statut, la base montre à tous ce qui n'est pas `draft`. Si l'amitié s'arrête, l'accès aussi. Un ami peut garder sa propre copie. L'adresse d'une photo reste lisible par qui la connaît, comme pour une recette privée.

### Toutes les familles de recettes sont de nouveau montrées (#104)

- **Ce qui change** : l'accueil et la page Recettes montrent les six familles, même celles qui n'ont pas encore de recette.
- **Pourquoi** : la grille complète est plus belle, c'est un choix. Ne plus masquer les familles vides.

### Recettes mises en avant, avertissements au partage, unités uniformes (#103)

- **Ce qui change** : « Les mieux notées du moment » ne montre que des recettes ayant au moins 3 avis d'autres personnes que leur auteur. Tant qu'il n'y en a pas trois, la page affiche « Dernières recettes publiées », celles avec photo d'abord. Le tri « Les plus populaires » ignore aussi la note de l'auteur. Les familles sans recette ne sont plus proposées.
- **Au partage** : un message signale l'absence de photo et les ingrédients cités dans une étape mais absents de la liste. Il n'empêche pas d'enregistrer.
- **Unités** : « 200g », « 50gr » et « 1 càc » s'affichent « 200 g », « 50 g » et « 1 cuillère à café » dans la fiche, le mode cuisine, l'impression, le frigo et la liste de courses.
- **Pourquoi** : une recette notée 5/5 par sa seule autrice arrivait en tête, et une recette partagée utilisait de l'huile et du parmesan sans les lister.
- **À savoir** : rien n'est réécrit en base, le formulaire montre toujours le texte saisi. La fiche et les cartes gardent la moyenne de tous les avis, auteur compris. La liste des aliments reconnus est volontairement courte (« crème » ou « pâte » ont trop de sens).

### Un test sur les liens « Tarifs » et « Mon abonnement » (#102)

- **Ce qui change** : rien à l'écran. Un test vérifie où mènent ces deux liens du pied de page, comme dans le budget et le sport.
- **Pourquoi** : dans les deux autres carnets, « Tarifs » menait au mauvais endroit.

### « Créer mon carnet » ouvre l'inscription (#101)

- **Ce qui change** : les deux boutons « Créer mon carnet » de l'accueil ouvrent directement le formulaire d'inscription.
- **Pourquoi** : ils menaient à la connexion, « Heureux de vous revoir ! », pour des personnes qui n'ont pas encore de compte.
- **À savoir** : un bouton qui invite à créer un compte pointe vers `/auth?inscription`, « Se connecter » vers `/auth`. Passer de l'une à l'autre change bien de formulaire. Test sur téléphone et ordinateur.

## 2026-12-27

### Le planning ne peut plus perdre des repas à l'ouverture (#100)

- **Ce qui change** : si le planning du compte arrive pile pendant l'ouverture de la page Planning, il s'affiche. Un repas ajouté pendant que le compte se charge pour la première fois est gardé, avec les autres.
- **Pourquoi** : pendant un tour de vérification, l'appli effaçait des repas toute seule. Le signal « le planning vient d'arriver » tombait entre l'affichage et la mise à l'écoute : l'écran croyait la semaine vide, et le premier repas ajouté effaçait tous les autres sur le compte. Rare (quelques millisecondes), mais avec perte de données.
- **À savoir** : pour afficher une donnée gardée sur l'appareil, passer par `useStoredValue`, jamais par `useState` + `addEventListener`. Historique de cuisine et préférence nutrition y passent aussi.

### Amis, abonnés, abonnements : l'onglet ouvert est annoncé (#99)

- **Ce qui change** : un lecteur d'écran dit lequel des trois onglets est ouvert.
- **Pourquoi** : il ne se voyait qu'à la couleur du bouton, repéré pendant les tours de vérification.

### Avis : la note n'est plus cochée d'avance (#98)

- **Ce qui change** : le formulaire d'avis s'ouvre sans étoile choisie. Publier sans note affiche « Choisissez de 1 à 5 étoiles avant de publier. » et n'envoie rien.
- **Pourquoi** : 5 étoiles étaient cochées d'office. Un seul appui sur « Publier » donnait un 5/5 que la personne n'avait pas choisi, et les moyennes montaient toutes seules.
- **À savoir** : `rating` vaut 0 tant que rien n'est choisi. Les avis déjà publiés ne changent pas.

### Le message d'échec d'import vouvoie comme le reste (#97)

- **Ce qui change** : quand l'import par lien échoue, le message dit « Réessayez dans un instant, ou saisissez la recette à la main ».
- **Pourquoi** : c'était la seule phrase du carnet qui tutoyait, repérée en relisant tous les textes pendant un tour complet.

### Un lien abîmé répond « introuvable » (#96)

- **Ce qui change** : un profil, une recette ou une collection dont l'adresse est coupée ou n'existe plus affiche « introuvable ». Avant, la page disait « Impossible de charger » ou montrait un profil vide nommé « Utilisateur ».
- **Pourquoi** : tour du site sans compte. La base refusait ces adresses, et chaque lien mal recopié arrivait dans les erreurs de la console d'administration.
- **À savoir** : contrôle dans `src/lib/linkIds.ts` (testé), à utiliser pour tout identifiant lu dans une adresse.

### « 14 jours gratuits » au lieu de « Gratuit » pour les visiteurs (#95)

- **Ce qui change** : l'accueil sans compte, l'encart d'inscription et le formulaire « Créer le compte » annoncent « 14 jours gratuits » ou « Essai gratuit », comme le reste du site.
- **Pourquoi** : tour du site sans compte. « Gratuit » tout court laissait croire que le carnet l'était pour toujours, alors que l'abonnement prend le relais après l'essai.
- **À savoir** : si la durée de l'essai change (`src/config/subscription.ts`), ces trois textes sont à revoir.

### Le profil public vouvoie comme le reste du carnet (#94)

- **Ce qui change** : sur le profil d'une personne sans recette partagée, le texte devient « Le badge Petite toque s'affiche dès la première recette publiée. »
- **Pourquoi** : tour complet du site avec le compte test. L'ancien texte tutoyait et s'adressait au visiteur comme si le profil était le sien.

### Moins de déploiements Vercel (#93)

- **Ce qui change** : les branches de travail `claude/…` ne créent plus d'aperçu Vercel. Seul `main` est mis en ligne.
- **Pourquoi** : le 26 décembre, la limite quotidienne de déploiements a été atteinte et « Vos habituels » (#92) n'a pas pu partir en ligne. Ces aperçus, protégés par une connexion, ne servaient pas.
- **À savoir** : réglage `git.deploymentEnabled` de `vercel.json`. Une branche `claude/…` n'a donc plus de contrôle « Vercel » sur sa PR. Un déploiement refusé pour cause de limite ne repart pas seul : il faut un nouveau commit sur `main` ou « Redeploy » dans Vercel.

## 2026-12-26

### Liste de courses : remettre ses articles habituels en les touchant (#92)

- **Ce qui change** : sous le champ d'ajout, « Vos habituels » propose les articles déjà tapés à la main (lait, pain, café, lessive), les plus fréquents d'abord. Un toucher les remet dans la liste avec leur dernière quantité. « Modifier » retire ceux qu'on ne veut plus voir.
- **Pourquoi** : une fois la liste vidée, tout ce qui ne vient pas d'une recette était à retaper chaque semaine.
- **À savoir** : un article déjà à acheter n'est pas proposé. Les habituels sont gardés sur l'appareil, pas sur le compte, et s'effacent à la déconnexion comme les autres copies. Règles dans `src/lib/shoppingHabits.ts` (testé). Aucun changement en base.

### La liste de courses suit le nombre de personnes à table (#91)

- **Ce qui change** : un curseur « À table » dans le planning règle les quantités de la liste de courses pour votre foyer. Une recette prévue deux fois compte double, et retirer un des deux repas enlève juste sa part. Ce qui est déjà coché est considéré comme acheté : seul le manque est ajouté. La fiche d'une recette prévue s'ouvre pour ce nombre de personnes.
- **Pourquoi** : une recette écrite pour 2 et prévue par une famille de 4 donnait des courses pour 2, et la même recette prévue deux soirs n'était achetée qu'une fois.
- **À savoir** : sans réglage, chaque recette garde son nombre de personnes. Une recette sucrée ou de petit déjeuner n'est jamais réduite (on ne fait pas un demi-gâteau). Des portions réglées à la main sur la fiche valent au moment où on ajoute la recette au planning, mais le planning ne les retient pas : le prochain calcul de cette recette reprend le nombre à table. Le réglage est gardé avec le compte (`user_metadata.table_size`), sans changement en base. Règles dans `src/lib/recipeShopping.ts`.

### Le message envoyé ne répète plus la description (#90)

- **Ce qui change** : « Partager » envoie le titre de la recette et son lien. La photo, le temps et la description viennent de l'aperçu.
- **Pourquoi** : dans WhatsApp, la description apparaissait deux fois, dans l'aperçu et dans le message.

### La photo et le titre quand on envoie une recette (#89)

- **Ce qui change** : le lien d'une recette partagée affiche sa photo, son titre, le temps et les portions dans WhatsApp, iMessage, Messenger, Telegram, etc. Sans photo : le titre et le logo.
- **Pourquoi** : tous les liens montraient « Carnet de recettes ». Les messageries ne lancent pas le JavaScript de l'appli, qui remplissait ces informations trop tard.
- **À savoir** : `vercel.json` envoie ces robots, et eux seuls, vers `api/recipe-preview.ts` ; un navigateur reçoit l'appli comme avant. Une recette privée n'affiche que le nom du carnet. Une messagerie garde souvent l'aperçu d'un lien déjà envoyé : un changement de photo ne s'y voit pas tout de suite.

### Choisir qui voit une recette, privée par défaut (#88)

- **Ce qui change** : le formulaire demande « Qui peut voir cette recette ? » : « Privée » (cochée au départ) ou « Partagée ». Les brouillons disparaissent, une recette pas finie est simplement une recette privée. Une recette privée sert partout pour son auteur : recherche, planning, frigo, recettes liées. « Mes recettes » se filtre par visibilité, et une étiquette « 🔒 Privée » s'affiche sur la carte et la fiche.
- **Aussi** : partager ou copier le lien d'une recette privée demande d'abord si on veut la rendre visible. Sans cela, la personne qui reçoit le lien ne verrait rien.
- **Pourquoi** : « Ajouter la recette » la montrait à tout le monde sans le dire, alors que le pied de page annonçait « Recettes privées ».
- **À savoir** : en base, « privée » s'écrit toujours `draft`, que la règle d'accès de la migration `0025` réserve à l'auteur : aucun script à lancer. Les recettes déjà partagées le restent. Pour lire « ce que la personne peut cuisiner », utiliser `getRecipesWithMine` ; `getRecipes` ne rend que les recettes partagées (profil public).


### Un lien direct vers l'inscription (#87)

- **Ce qui change** : l'adresse `/auth?inscription` ouvre le formulaire d'inscription. Sans ce mot, la page s'ouvre toujours sur la connexion.
- **Pourquoi** : « Créer mon compte » et « Essayer gratuitement », sur lescarnets.app, menaient à l'écran de connexion. Il fallait trouver soi-même l'onglet d'inscription.
- **À savoir** : les adresses utilisées par la vitrine sont dans son `src/config.ts` (`signupUrl`).

## 2026-12-25

### Se déconnecter n'agit que sur l'appareil utilisé (#86)

- **Ce qui change** : « Se déconnecter » ferme la session de cet appareil seulement. Les quatre sites restent liés dans le même navigateur.
- **Pourquoi** : la déconnexion fermait toutes les sessions du compte. Se déconnecter sur l'ordinateur obligeait à se reconnecter sur le téléphone.
- **À savoir** : `signOut` de Supabase agit partout par défaut, toujours préciser `scope: 'local'`. Pour fermer les autres appareils (téléphone perdu), il faut changer de mot de passe depuis le Hub.

### Retirer sa photo de profil (#85)

- **Ce qui change** : le profil a un bouton « Retirer la photo ». Une photo retirée ou remplacée est effacée pour de bon.
- **Pourquoi** : le fichier restait stocké et visible par toute personne ayant gardé son adresse.
- **À savoir** : les photos remplacées avant cette version restent stockées. Le sport et les recettes rangent leurs photos dans le même dossier `avatars`, avec un fichier chacun.

### Boutons nommés pour les lecteurs d'écran (#84)

- **Ce qui change** : dans le formulaire de recette, chaque bouton « Supprimer » dit quel ingrédient ou quelle étape il enlève.
- **Pourquoi** : une liste de boutons tous annoncés « Supprimer » ne permet pas de savoir lequel on touche.

### Imprimer le planning sans pages blanches (#83)

- **Ce qui change** : « Imprimer le planning » sort une ou deux feuilles, au lieu de huit dont six blanches.
- **Pourquoi** : la page affichée était rendue invisible à l'impression, mais gardait toute sa hauteur sur le papier.
- **À savoir** : pour masquer un écran à l'impression, utiliser `display: none` (comme la liste de courses), jamais `visibility: hidden` seul. Le nombre de pages est vérifié par `npm run e2e`.

### Annuler un lien de partage de la liste de courses (#82)

- **Ce qui change** : un lien déjà créé reste affiché après un rechargement, avec « Annuler ce lien ».
- **Pourquoi** : un lien envoyé à la mauvaise personne restait valable 7 jours, et au bout de 5 liens il fallait attendre pour en créer un autre.
- **À savoir** : le bouton apparaît une fois la migration `0035` (dépôt vitrine-carnet) exécutée. Avant, la carte fonctionne comme aujourd'hui.

### Menu « Collection » visible sur téléphone (#81)

- **Ce qui change** : sur une recette à soi, le menu « Collection » s'ouvre en entier à l'écran. Il se referme en touchant ailleurs ou avec Échap. Le champ anti-gaspi du mode frigo est annoncé correctement aux lecteurs d'écran. L'import, le profil et la page des relations ne débordent plus sur petit écran avec texte agrandi.
- **Pourquoi** : le bouton est dans la première colonne pour l'auteur de la recette, et le menu, aligné à droite du bouton, sortait à gauche de l'écran : impossible de choisir ou de créer une collection.
- **À savoir** : la place du menu est calculée à l'ouverture (`placePanel`). Un débordement à gauche ne crée pas de barre de défilement : le contrôle habituel de largeur de page ne le voit pas. Le geste est rejoué par `npm run e2e`.

### Titre obligatoire, retour en brouillon, photos des avis (#80)

- **Ce qui change** :
  - **Titre** : un titre fait seulement d'espaces est refusé, à l'ajout comme à la modification.
  - **Repasser en brouillon** : une recette publiée peut redevenir visible par son auteur seul, depuis « Modifier ».
  - **Avis** : « Retirer la photo » enlève bien la photo d'un avis déjà publié. Une photo remplacée, retirée ou dont l'avis est supprimé est effacée du stockage.
  - **Quantités** : à partir de 1 000, les grammes et millilitres passent en kilos et en litres, et une fourchette s'écrit en fractions simples (« 2 à 2 2/3 gousses »).
- **Pourquoi** : second essai du site en ligne, cette fois en publiant vraiment des recettes et des avis. Un titre d'espaces effaçait le titre d'une recette publiée.
- **À savoir** : `releaseRecipeImage` vérifie maintenant les recettes et les avis avant d'effacer un fichier.

### Corrections après un essai complet sur le site en ligne (#79)

- **Ce qui change** :
  - **Profil** : « Enregistrer le profil » marche même si la bio n'a jamais été remplie.
  - **Photos** : changer la photo d'une recette dupliquée n'efface plus celle de l'originale. Supprimer une recette efface aussi sa photo, si aucune autre recette ne l'affiche.
  - **Durées** : la fiche, l'impression, le planning, l'accueil et le profil écrivent « 1 h 15 », comme les cartes, au lieu de « 75 min ».
- **Pourquoi** : le site en ligne a été essayé fonction par fonction avec un compte de test. Un compte sans bio ne pouvait pas changer son pseudo.
- **À savoir** : effacer une photo passe toujours par `releaseRecipeImage`, qui vérifie d'abord qu'elle ne sert plus. Les photos des recettes supprimées avant cette version restent dans le stockage.

### Tests dans le navigateur : fausse base remise à jour (#78)

- **Ce qui change** : la fausse base des tests rend les lignes supprimées et répond aux demandes de comptage, comme la vraie.
- **Pourquoi** : elle doit rester identique dans les trois carnets, et la version du sport venait d'être complétée.
- **À savoir** : aucun changement dans l'application.

### Filtres, recherche, frigo, courses et planning : grande vérification (#77)

- **Ce qui change** :
  - **Filtres** : un tri, un temps ou un régime suffit à afficher des recettes, « Voir toutes les recettes » est proposé, et les choix restent quand on revient d'une fiche ou qu'on recharge. Sur téléphone, un bouton annonce le nombre de résultats sous les filtres. Une recette sans durée n'est plus classée « rapide ».
  - **Régimes** : « Végétarien » est ajouté. Un gâteau à la farine n'est plus « sans gluten », un bouillon de volaille n'est plus végétarien.
  - **Recherche** : accents, pluriels et ordre des mots ne comptent plus, et « ail » ne trouve plus « volaille ».
  - **Frigo** : « lait » ne valide plus « laitue », le sel et l'eau ne sont plus réclamés, la liste reste après rechargement.
  - **Nutrition et coût** : quantités relues (« 1 1/2 », « 3 cuillères à soupe », « 80 de beurre »). Un gâteau annoncé à 9 339 kcal par part passe à 552.
  - **Courses** : « 6 œufs, 500 g pâtes, lait » crée trois articles, rayons corrigés, rayons « Boulangerie » et « Maison et hygiène » ajoutés.
  - **Planning** : une semaine générée ne sort plus du régime choisi, ne sert pas deux fois le même plat dans la journée, et remplacer un repas retire ses anciens ingrédients des courses. La fenêtre de choix tient sur un téléphone.
  - **Recette collée** : les durées sur la ligne suivante et « Préparation (3 étapes) » sont compris ; la description est facultative.
- **Pourquoi** : certains filtres donnaient des résultats faux ou vides. La cause était commune : les aliments étaient cherchés comme des bouts de texte, et non comme des mots.
- **À savoir** : `src/lib/foodWords.ts` est la seule façon de lire un ingrédient. Régimes, frigo, courses, nutrition et recettes proches passent par lui : ne pas refaire de recherche avec `includes`. Les régimes restent une estimation d'après les ingrédients écrits.

### Un onglet resté ouvert récupère la nouvelle version (#76)

- **Ce qui change** : après une mise en ligne, ouvrir une page depuis un onglet resté ouvert recharge le carnet une fois, puis affiche la page. Les fichiers disparus répondent maintenant « introuvable » au lieu de la page d'accueil. Les situations normales (mot de passe faux, session expirée, réseau coupé) ne sont plus signalées comme des erreurs.
- **Pourquoi** : la console montrait « Cannot read properties of undefined (reading 'default') », « Unexpected token '<' » et « Failed to fetch dynamically imported module ». Le rechargement existait déjà, mais il retenait l'erreur et React plantait avant qu'il ait lieu.
- **À savoir** : `src/lib/chunkReload.ts` est appelé par `ErrorBoundary`, donc seulement pour une page à afficher. Un chargement en arrière-plan qui échoue ne recharge rien. La liste des situations normales est dans `isExpected` (`errorThrottle.ts`), identique dans les 4 dépôts.

### Gestes importants rejoués avant chaque fusion (#75)

- **Ce qui change** : à chaque proposition de modification, un navigateur ouvre le carnet comme sur un
  téléphone et refait les gestes qui comptent : ajouter et cocher un article de la liste de courses, la même chose sans réseau en
  rouvrant le carnet, envoyer un ingrédient d'une recette dans la liste.
  Il ouvre aussi les pages principales, qui doivent s'afficher sans erreur ni débordement.
- **Pourquoi** : les tests existants vérifient les calculs, pas ce qui se passe à l'écran. Une séance
  introuvable ou un solde faux se découvrait à l'usage.
- **À savoir** : contrôle « Gestes importants » sur GitHub, `npm run e2e` sur un ordinateur. Une base en
  mémoire remplace la vraie : aucun compte n'est touché, mais les droits et les fonctions SQL ne sont
  pas vérifiés par ces tests.

## 2026-12-24

### Notifications sur téléphone (#74)

- **Ce qui change** : les jours où un repas est au planning, une notification rappelle
  le menu du midi et du soir, même carnet fermé. L'heure se choisit, et l'interrupteur est coupé
  par défaut (page Profil).
- **Pourquoi** : les rappels du jour ne se voyaient qu'en ouvrant le carnet.
- **À savoir** : demande la fonction `send-push` et la migration `0033` (dépôt
  vitrine-carnet) ; sans elles, rien n'est proposé. Le réglage vaut pour un
  appareil. Sur iPhone, le carnet doit être sur l'écran d'accueil. Se
  déconnecter arrête les envois sur l'appareil.

### Une liste de courses à plusieurs (#73)

- **Ce qui change** : depuis la page Courses, vous créez un lien et vous
  l'envoyez. La personne qui accepte utilise la même liste que vous, avec son
  compte : ce que l'un ajoute ou coche apparaît chez l'autre en quelques
  secondes. Ses articles du moment rejoignent la liste commune. Chacun peut
  partir, et le propriétaire peut retirer quelqu'un.
- **Pourquoi** : les courses se font souvent à deux, et chacun avait sa liste.
- **À savoir** : demande la migration `0032` (dépôt vitrine-carnet). Sans elle,
  rien n'est proposé et la liste marche comme avant. Seule la liste est
  partagée, ni les recettes ni le planning. Retirer un repas du planning
  n'enlève que les ingrédients qu'on a ajoutés soi-même. L'ajout sans réseau
  marche aussi dans une liste partagée.

## 2026-12-23

### Grand ménage : recherche commune et code mort retiré (#72)

- **Ce qui change** : rien à l'écran. La recherche et le tri de Recettes, Mes
  recettes et Mes favoris partagent les mêmes fonctions, désormais testées. Un
  composant et une feuille de style jamais utilisés sont supprimés.
- **Pourquoi** : la même recherche était écrite trois fois, donc une amélioration
  pouvait en oublier une.
- **À savoir** : l'ancienne copie du webhook de paiement est supprimée. Elle
  contenait encore un défaut corrigé en août dans vitrine-carnet (un abonné actif
  pouvait être bloqué) : la redéployer aurait cassé l'abonnement. La notice
  `SETUP-PAIEMENT.md`, dépassée, part avec elle.

### Le catalogue peut dépasser 1 000 recettes (#71)

- **Ce qui change** : le catalogue, mes recettes, les favoris et les notes
  moyennes sont lus en entier, même au-delà de 1 000 lignes.
- **Pourquoi** : la base rend au plus 1 000 lignes par lecture, sans le dire. Les
  notes moyennes auraient été fausses les premières, une ligne étant lue par
  avis.
- **À savoir** : `src/lib/readAllRows.ts` (testé), identique dans les trois
  carnets. Toute nouvelle liste qui grandit avec le temps passe par lui.

### Planning et courses vides : plus de boutons sans effet (#70)

- **Ce qui change** : tant que la liste de courses ou le planning est vide, les
  compteurs à zéro et les boutons « Imprimer », « Vider » ou « Supprimer les
  cochés » ne s'affichent pas. Ils reviennent au premier ajout.
- **Pourquoi** : sur téléphone, ils repoussaient l'ajout d'un ingrédient plus
  bas, pour des boutons qui ne faisaient rien.

### Connexion et pages lisibles par un lecteur d'écran (#69)

- **Ce qui change** : sur la connexion, les champs « Email », « Mot de passe » et « Pseudo » sont reliés à leur nom : toucher le nom ouvre le champ, un lecteur d'écran l'annonce, et le téléphone propose le mot de passe enregistré. Titres, menus et bandeau d'essai sont aussi nommés, et le texte de la bio vide est plus lisible.
- **Pourquoi** : contrôle automatique d'accessibilité passé sur toutes les pages, sur téléphone.

### Plus de pages prêtes hors ligne, et un message clair pour les autres (#68)

- **Ce qui change** : mes recettes, collections, frigo, outils et profil s'ouvrent
  aussi sans réseau. Une page qui n'est pas gardée sur l'appareil affiche « Page
  indisponible sans réseau » au lieu de « Oups, un petit accroc ». Se
  déconnecter sans réseau répond tout de suite que ce n'est pas possible.
- **Pourquoi** : le message laissait croire à un bug, et ces pages manquaient tant
  qu'on ne les avait pas déjà ouvertes. La déconnexion, elle, restait en suspens
  puis se faisait plus tard, au retour du réseau.

### Recettes et liste de courses utilisables sans réseau (#67)

- **Ce qui change** : sans réseau, le carnet s'ouvre dans sa dernière version,
  sans redemander de connexion. Le catalogue, les fiches déjà ouvertes, les
  recettes du planning et les favoris restent lisibles. La liste de courses se
  coche, se complète et se vide hors ligne : les changements partent au retour
  du réseau. Un bandeau jaune dit quand on voit une copie.
- **Pourquoi** : au supermarché ou dans une cuisine mal couverte, le carnet
  rouvrait une vieille version, affichait la page de connexion ou une liste vide.
- **À savoir** : les autres modifications (ajouter une recette, une note, un avis)
  demandent toujours du réseau. Les 30 premières recettes du planning et des
  favoris sont préparées une fois par jour. Les copies s'effacent à la
  déconnexion ; des courses pas encore envoyées restent sur l'appareil et partent
  à la reconnexion du même compte.

### La recette en cours et les changements hors ligne ne se perdent plus (#66)

- **Ce qui change** : en mode cuisine, l'étape, les ingrédients prêts et les
  minuteurs survivent à un rechargement. Sur les autres pages, une barre montre
  le temps restant, sonne à la fin et ramène à l'étape. Le planning et les plats
  cuisinés modifiés sans réseau partent vers le compte plus tard, même si
  l'appli a été fermée entre-temps.
- **Corrigé aussi** : les minuteurs lancés s'affichaient en blanc sur blanc
  depuis l'harmonisation des styles (#65).
- **Pourquoi** : une séance de sport perdue a fait chercher le même défaut ici.
  Un téléphone qui recharge la page effaçait les minuteurs ; à la réouverture,
  le compte écrasait ce qui avait été noté hors ligne.
- **À savoir** : `src/lib/accountSync.ts` garde sur l'appareil le dernier état
  confirmé par le compte, et compare. Fichier identique dans le carnet de sport.
  Une recette en cours est oubliée après six heures. La sonnerie demande que
  l'appli soit ouverte : pas de notification quand le téléphone est verrouillé.


### Le même style visuel dans les trois carnets (#65)

- **Ce qui change** : barre du haut, menus déroulants, menu mobile, barre
  d'onglets, bandeaux de page, cartes, chiffres clés, boutons, champs et listes
  de choix ont maintenant la même forme, les mêmes tailles et les mêmes ombres
  dans les recettes, le budget et le sport. Seule la couleur change.
- **Dans ce carnet** : bandeaux de page de la même couleur pastel, planning
  réorganisé (résumé en haut, puis bilan, variété et idées en cartes), fin des
  pictogrammes qui recouvraient les calories sur les cartes de recettes,
  champs de connexion alignés sur les autres formulaires.
- **Pourquoi** : en passant d'un carnet à l'autre, les arrondis, les ombres, les
  menus et les boutons différaient, et des cartes encadrées s'empilaient les
  unes dans les autres.
- **À savoir** : ces styles vivent dans `src/pop.css`, **identique dans les trois
  dépôts** : une modification se reporte partout, comme pour
  `ui/PopDropdown.tsx`, `ui/NavDrawer.tsx` et `ui/StatCard.tsx`. Une carte posée
  dans une carte devient d'office une tuile sans ombre.

### Mot de passe oublié et messages de connexion en français (#64)

- **Ce qui change** : l'écran de connexion a un lien « Mot de passe oublié ? » qui ouvre la page de `lescarnets.app`. Les refus de connexion s'affichent en français.
- **Pourquoi** : une personne qui oubliait son mot de passe restait bloquée, avec un message en anglais (« Invalid login credentials »).
- **À savoir** : la page est dans le dépôt vitrine, car le compte est commun aux trois carnets. Traductions dans `src/lib/authErrors.ts` : un message inconnu est affiché tel quel.

### Message d'inscription plus clair (#63)

- **Ce qui change** : après une inscription, le message dit de toucher le bouton de l'e-mail reçu et de regarder dans les indésirables s'il n'est pas là.
- **Pourquoi** : les e-mails de confirmation peuvent arriver dans les indésirables, et rien ne le disait.

### Le planning ne s'efface plus depuis un nouvel appareil (#62)

- **Ce qui change** : ouvrir la page Planning sur un nouvel appareil affiche la semaine enregistrée, et ajouter un repas n'efface plus les autres. De retour dans l'appli, le planning et la liste de courses se mettent à jour avec ce qui a été fait ailleurs. Une modification faite sans réseau repart au retour du réseau, tant que la page reste ouverte.
- **Pourquoi** : la page gardait le planning vide lu à l'ouverture, avant l'arrivée de celui du compte. Le premier ajout enregistrait donc une semaine avec un seul repas, et supprimait le reste. Reproduit sur le site en ligne.
- **À savoir** : `src/lib/onReturn.ts` (identique dans les trois carnets) : après 30 secondes d'absence, relecture discrète, abandonnée si une fenêtre ou un champ est actif, ou si la personne touche l'écran pendant la lecture. Le navigateur retient à quel compte appartient sa copie (`cr-sync-owner`) : une semaine vidée ailleurs ne revient plus, et le planning d'une personne ne passe plus dans le compte vide d'une autre sur le même appareil.

## 2026-12-22

### Brouillons visibles dans le planning (#61)

- **Ce qui change** : un brouillon ajouté au planning de la semaine y apparaît. Le profil ne propose plus le début de l'adresse e-mail comme pseudo.
- **Pourquoi** : essai complet sur la vraie base. Le repas était enregistré, mais la case restait vide, car le planning ne chargeait que les recettes publiées.
- **À savoir** : « Remplir la semaine » ne pioche toujours pas dans les brouillons.

### Curseurs, cartes de catégories et plusieurs minuteurs en cuisine (#60)

- **Ce qui change** : dans le formulaire de recette, la préparation, la cuisson
  et les portions se règlent avec un curseur à la minute près (toucher la
  valeur permet de la taper, par exemple 8 h de mijotage). La catégorie se
  choisit sur des cartes illustrées, la difficulté sur trois boutons. En mode
  cuisine, on peut lancer plusieurs minuteurs à la fois, ajouter ou retirer une
  minute, lancer une durée libre, et quitter l'écran sans les perdre : un
  bouton « revenir en cuisine » affiche le temps restant.
- **Pourquoi** : reprendre dans ce carnet ce qui a servi dans le carnet de
  sport. Un seul minuteur ne suffisait pas quand le four et les pâtes tournent
  en même temps, et lancer le second effaçait le premier.
- **Aussi corrigé** : quand l'enregistrement échoue, le message dit quoi faire
  (connexion, session expirée ou valeur refusée) et s'affiche à côté du bouton,
  plus seulement tout en haut du formulaire. Quelques consignes tutoyaient.
- **À savoir** : les minuteurs vivent dans la page de la recette. Ils
  s'arrêtent si on change de recette ou si on ferme l'onglet. `PopSlider` et
  `sliderValues.ts` sont communs avec le carnet de budget, aux couleurs près.

### Avis et recettes : enregistrements plus sûrs (#59)

- **Ce qui change** : publier ou modifier un avis met à jour l'avis existant, ou le crée s'il n'y en a pas. Les temps de préparation, de cuisson et les portions saisis avec une virgule sont arrondis, y compris dans un brouillon.
- **Pourquoi** : vérification de tous les enregistrements après une panne dans le carnet de sport. Ces colonnes n'acceptent que des entiers, et les avis s'appuyaient sur une contrainte unique qui n'apparaît dans aucune migration.
- **À savoir** : ne pas utiliser `upsert` avec `onConflict` sur des colonnes sans contrainte unique ou clé primaire dans les migrations. Arrondi dans `src/lib/wholeNumber.ts`.

## 2026-12-19

### Textes réécrits pour ne plus faire « généré par IA » (#58)

- **Ce qui change** : les textes sont plus concrets et décrivent ce que fait l'appli. Les tirets longs « — » sont remplacés par une ponctuation normale, et les formules creuses (« en toute sérénité », « sans prise de tête », « en un clic », « la puissance d'un tableur… », « le même soin ») sont retirées. Les halos flous décoratifs restés dans le code sont supprimés. Zones touchées : Présentation pour les visiteurs, page d'accueil, pied de page, carte de bienvenue, planning (« Remplir la semaine » remplace « ✨ Générer la semaine »), bouton « Pas d'idée ? » à la place de « Bouton magique », et balises de partage, qui tutoyaient alors que l'appli vouvoie.
- **Pourquoi** : demande explicite. Aucun carnet ne doit donner l'impression d'avoir été écrit par une IA, ce qui serait un signal d'alerte pour les visiteurs.
- **À savoir** : la règle « Textes sans effet IA » est ajoutée dans `CLAUDE.md`. Le « — » reste admis seul pour une case vide dans un tableau.

### Chloé n'a plus la tête coupée quand elle saute (#57)

- **Ce qui change** : en bas de page, Chloé n'est plus coupée qu'en bas, derrière le bloc. Quand on la touche et qu'elle saute, sa tête reste entière.
- **Pourquoi** : retour sur téléphone : pendant l'animation, le haut de sa tête était tronqué, dans les 4 carnets.
- **À savoir** : le cadre `.chloe-peek-frame` utilise `clip-path: inset(-200% -100% 0 -100%)` au lieu de `overflow: hidden`. Le correctif est identique dans les 4 dépôts.

## 2026-12-18

### Rechargement automatique après une mise en ligne (#56)

- **Ce qui change** : un onglet resté ouvert pendant une mise en ligne se recharge tout seul une fois au lieu de planter en changeant de page.
- **Pourquoi** : audit avec un compte réel ; le journal d'erreurs de la console d'administration montrait « Failed to fetch dynamically imported module ».
- **À savoir** : `src/lib/chunkReload.ts` écoute `vite:preloadError` (rechargement au plus une fois toutes les 10 s).

### Audit : corrections de petits défauts (#55)

- **Ce qui change** :
  - Une recette inexistante ou retirée affiche « Cette recette n’existe pas ou n’est plus disponible » au lieu d'une erreur de chargement (et n'est plus signalée comme une panne).
  - Une recette sans cuisson affiche « Sans cuisson » au lieu de « 0 min ».
  - La touche Échap ferme la fenêtre de choix de recette du planning et l'éditeur de la console d'administration.
- **Pourquoi** : audit complet des carnets.
- **À savoir** : nouveau hook `useEscapeKey` (`src/lib/useEscapeKey.ts`). Le mode cuisine guidé ne se ferme volontairement pas avec Échap : cela effacerait un minuteur en cours.

### Planning : calories jour par jour et variété de la semaine (#54)

- **Ce qui change** : le bilan de la semaine du planning montre les calories estimées de chaque jour (le jour le plus copieux en Tomate, la moyenne en pointillés, détail au survol). Une nouvelle carte « Variété de la semaine » découpe les repas planifiés par catégorie et donne un conseil : une catégorie qui écrase les autres, aucun repas végétarien sur une semaine remplie, ou un bravo.
- **Pourquoi** : demande de visuels analytiques, mais seulement s'ils servent à décider. Les calories par jour font repérer un jour trop chargé ou trop léger ; la variété dit s'il faut changer un repas.
- **À savoir** : volontairement, pas de graphique des macros (la ligne « Moyenne / jour » suffit) ni de classement des recettes les plus cuisinées (l'historique ne garde ni dates ni suivi utile). Le graphique des calories respecte le réglage « flouter la nutrition ». Calculs purs et testés dans `src/lib/chartData.ts` ; une catégorie garde toujours sa couleur (Boisson en gris).

## 2026-12-17

### Avis : accord pour être affiché sur le site des Carnets (#53)

- **Ce qui change** : la page « Avis » propose une case « J’accepte que mon avis soit affiché sur le site des Carnets (sans mon e-mail) », avec un prénom ou pseudo facultatif (40 caractères). Rien n’est publié automatiquement : l’équipe choisit ensuite, dans la console d’administration, quels avis consentants apparaissent sur la page d’accueil de la vitrine.
- **Pourquoi** : rendre la vitrine plus convaincante avec de vrais avis d’utilisateurs, sans jamais en afficher un sans l’accord de son auteur.
- **À savoir** : les colonnes `public_consent` et `public_name` viennent de la migration 0023 (dépôt vitrine-carnet). Tant qu’elle n’est pas appliquée, l’envoi réessaie automatiquement sans ces champs (erreur `PGRST204`/`42703`) : le message n’est jamais perdu, seul l’accord de publication l’est. `src/lib/feedbackRules.ts` reste identique dans les trois carnets.

### Plus rapide et plus lisible : audit vitesse et accessibilité (#52)

- **Ce qui change** : les polices Fredoka et Nunito sont hébergées par l'app (`public/fonts`, licence OFL jointe) au lieu d'être chargées chez Google ; le logo affiché est une petite version WebP (`logo-192.webp`, 10 Ko au lieu de 52 Ko) ; un `robots.txt` est ajouté ; le service worker garde polices et logo pour le hors-ligne (version de cache incrémentée). Contrastes : tomate profond (`terracotta-deep`), vert profond (`sage-deep`, `green-700`) et `yellow-700` légèrement assombris, textes gris en `stone-500` minimum, badges verrouillés lisibles (plus d'opacité réduite), carte « Ajouter une recette » du profil en Tomate avec texte encre. Libellés ajoutés aux champs photo (recette, avis, profil) ; la page Avis n'a plus deux zones principales imbriquées.
- **Pourquoi** : audit Lighthouse et axe des pages. La feuille de polices Google bloquait l'affichage (jusqu'à 0,9 s) et envoyait l'adresse IP des visiteurs à Google, un point sensible au regard du RGPD. Le contrôle d'accessibilité relevait des textes sous le contraste minimal (4,5:1) et des champs sans nom lisible par un lecteur d'écran.
- **À savoir** : ne pas remettre de lien vers fonts.googleapis.com. Une nouvelle graisse se déclare dans le bloc `@font-face` en fin de `src/index.css` (les fichiers couvrent déjà 400 à 900). Pour un texte gris secondaire, utiliser `slate-500`/`stone-500` minimum : `-400` est réservé aux icônes et bordures.

### Code allégé : la fiche recette découpée en blocs (#51)

- **Ce qui change** : `RecipeDetailsPage` délègue désormais son affichage à cinq composants de `src/components/recipes/` : `RecipeHero` (en-tête), `RecipeQuickActions` (actions rapides), `RecipeIngredientsAndSteps` (ingrédients et étapes, avec `RecipeStepsSection`) et `GuidedCookingMode` (mode cuisine guidé plein écran). La page garde l'état, les minuteurs et les actions, qu'elle passe aux blocs.
- **Pourquoi** : avec 1 741 lignes d'un seul tenant, la page la plus utilisée était aussi la plus risquée à modifier. Rien ne change à l'écran : les blocs ont été déplacés tels quels.
- **À savoir** : la page tombe à 1 099 lignes. Le reste, c'est la logique (chargement, minuteurs, favoris, planification) : la découper demanderait des hooks dédiés, laissés pour plus tard. Le mode cuisine reçoit la référence du balayage sous le nom `swipeStartRef` (exigence du lint des hooks).

### Fin d'essai plus claire

- **Ce qui change** : dans les 3 derniers jours d'essai, le bandeau dit « Plus que 2 jours d'essai : abonnez-vous pour garder votre carnet », propose « S'abonner » et ne se masque plus. Chloé le rappelle aussi une fois par jour dans les rappels du jour.
- **Pourquoi** : la fin d'essai arrivait sans prévenir ; les derniers jours sont ceux où l'on décide.
- **À savoir** : seuil et texte communs aux 3 carnets (`TRIAL_ENDING_DAYS`, `buildTrialReminder` dans `src/lib/reminders.ts`).

### Rappels du jour avec Chloé

- **Ce qui change** : une fois par jour, à l'ouverture de l'accueil, Chloé surgit en bas de l'écran avec un « petit rappel du jour » : ce qui est au menu ce midi et ce soir, et pour demain un mot sur la liste de courses, d'après le planning. Chaque rappel est un lien. Un interrupteur « Rappels du jour » (activé par défaut) permet de les couper.
- **Pourquoi** : donner une raison de revenir chaque jour et éviter les oublis.
- **À savoir** : c'est un rappel **dans l'app**, visible quand on l'ouvre. Une vraie notification sur téléphone fermé demanderait un serveur d'envoi (clés, fonction planifiée), non mis en place. Logique pure et testée dans `src/lib/kitchenReminders.ts` ; socle commun `src/lib/reminders.ts` et `src/components/playful/DailyReminder.tsx` (identiques dans les 3 carnets).

### Vérification mobile : petits défauts corrigés

- **Ce qui change** :
  - **Menu mobile** : en ouvrant le menu, une bande censée adoucir le défilement recouvrait le haut du contenu (le bouton « Accueil »). Elle se place maintenant au-dessus, sans rien masquer.
  - **Vouvoiement** : les derniers textes au « tu » (accueil, planning, recettes, formulaire, installation, page d'erreur) passent au « vous », comme le reste du carnet.
  - **Pourcentages** : espace insécable avant « % » (planning, frigo, mode cuisine).
  - **Profil** : le choix du curseur est masqué sur les écrans tactiles.
- **Pourquoi** : revue complète du carnet en taille téléphone (360 et 390 px). Aucune page ne déborde en largeur.

### Les erreurs de sauvegarde remontent enfin au suivi d'erreurs

- **Ce qui change** : en production, chaque `console.error` (sauvegarde ratée, synchro en échec, lecture refusée…) est désormais envoyé dans `client_errors`, avec son contexte (« Erreur lors de la sauvegarde — Failed to fetch »). Les erreurs Supabase (objets `{ message, code }`) sont lues correctement. Une même erreur vue deux fois (ErrorBoundary puis console) ne part qu'une fois.
- **Pourquoi** : le suivi d'erreurs ne voyait que les plantages. Les échecs rattrapés dans des `catch`, ceux qu'un utilisateur subit sans rien dire, restaient invisibles.
- **À savoir** : la console du navigateur garde son comportement. Le plafond de 10 envois par session et l'anti-doublon d'une minute s'appliquent toujours ; la logique de lecture est pure et testée (`fromConsoleArgs` dans `src/lib/errorThrottle.ts`, identique dans les 4 dépôts).

## 2026-12-16

### Chloé fête vos paliers en cuisine

- **Ce qui change** : après « J'ai cuisiné », Chloé surgit en bas de l'écran pour fêter le premier plat, les paliers de plats cuisinés (5, 10, 25, 50, 100, 200) et de recettes différentes (10, 25, 50, 100).
- **Pourquoi** : fêter les vraies réussites pour donner envie de revenir cuisiner.
- **À savoir** : logique pure et testée dans `src/lib/cookingMilestones.ts`, basée sur l'historique local de cuisine ; affichage via `celebrate()` et `CelebrationHost`. Rien ne s'affiche si « Animations ludiques » est coupé.

### Animations ludiques : Chloé vivante et explosions d'emoji

- **Ce qui change** : Chloé sautille et laisse échapper des cœurs quand on la
  survole ou la touche (accueil, premiers pas). Elle surgit aussi au-dessus du
  pied de page en faisant défiler, avec une petite phrase (« Bon appétit ! »…).
  Un clic sur une famille de recettes fait jaillir ses ingrédients : fraises et
  cupcakes pour les desserts, citrons et glaçons pour les boissons… Des cœurs
  jaillissent à l'ajout d'un favori, des confettis sur « J'ai cuisiné », des dés
  sur la recette surprise. L'interrupteur se trouve dans le profil, sous le
  curseur.
- **Pourquoi** : rendre les carnets plus vivants et mignons, dans l'esprit du
  curseur « gant de cuisine » : de petites surprises qui récompensent les
  gestes du quotidien.
- **À savoir** : réglage « Animations ludiques » (activé par défaut, clé locale
  `lescarnets-playful`). « Réduire les animations » du système coupe tout.
  Aucun son. Les explosions se déclarent avec `data-burst="🍓,🧁"` (option
  `data-burst-count`) ou `burstAtCenter([...])` après un enregistrement réussi.
  Le code de `src/lib/playful.ts` et de `src/components/playful/` est
  identique dans les 4 dépôts.

### Chasse aux derniers restes de l'ancienne identité

- **Ce qui change** : les cartes de recette et les pages de catégorie prennent la
  couleur de leur famille (Pomme, Tomate, Bonbon, Soleil, Électrique, Lilas), au
  lieu des anciens pastels codés en dur. Les barres de recherche et les champs
  passent en blanc avec un contour encre épais, et un relief « autocollant » au
  focus. Les filtres actifs (Communauté, Vegan…) sont des pastilles pleines, sans
  halo. Les effets « verre dépoli » (flou d'arrière-plan) disparaissent.
  Plusieurs dégradés tombent aussi : l'import de recette, le bas des photos et
  les cartes Outils. Les erreurs utilisent la nouvelle couleur `danger`
  (framboise). L'impression des courses et du planning reprend l'encre et le
  Tomate, et le curseur « gant de cuisine » est redessiné (Tomate à pois, poignet
  Soleil).
- **Pourquoi** : après la refonte, des détails gardaient l'ancien style (orange
  doux, verts pastel, halos, flous), ce qui cassait la cohérence de la marque.
- **À savoir** : le curseur est désormais un PNG (`public/cursor-gant-cuisine.png`,
  point actif à 6 px × 6 px). Le sprite `public/icons.svg`, inutilisé et hérité
  du gabarit Vite, a été supprimé. Les jetons `danger`, `danger-soft` et
  `danger-deep` vivent dans `src/index.css`.

### Nouvelles illustrations des catégories de recettes

- **Ce qui change** : les six badges des « grandes familles » (Apéritifs,
  Plats, Desserts, Petit-déjeuner, Boissons, Vegan) sont redessinés dans
  l'identité « Pop autocollant » : Chloé en toque, sur la couleur de la
  catégorie, tient le plat qui la représente (salade, pâtes, cupcake,
  pancakes, citronnade, carotte). Les cartes des familles prennent la même
  couleur en aplat, et les derniers dégradés des styles de catégorie
  disparaissent.
- **Pourquoi** : les anciennes illustrations (style manga, PNG de 500 Ko)
  détonnaient avec la nouvelle identité.
- **À savoir** : les badges sont désormais des SVG d'environ 4 Ko
  (`public/categories/*.svg`, déclarés dans `src/data/recipeOptions.ts`).
  Nouveaux jetons `bonbon`, `electrique`, `lilas` (variantes `-soft` et
  `-deep`) et `honey-deep` dans `src/index.css`.

### Nouvelle identité « Pop autocollant » et nouvelle Chloé

- **Ce qui change** : le carnet change de look. Fond crème, texte et contours
  encre (#22183A), couleur reine Tomate (#FF5B3A), titres en Fredoka et texte
  en Nunito, cartes et boutons façon autocollant (contour encre + ombre pleine
  décalée), fonds de page en aplat crème à petits points. Chloé est redessinée
  (version vectorielle, en toque) : nouveau logo, nouvelles icônes d'app, et
  elle apparaît sur l'accueil (elle se penche au-dessus de la carte « On
  cuisine quoi ? ») et dans le guide des premiers pas.
- **Pourquoi** : donner aux Carnets une vraie identité commune, reconnaissable
  au premier coup d'œil, avec une couleur vive par carnet.
- **À savoir** : tout passe par les jetons de `src/index.css` (les rampes
  `orange`, `stone`, `green` et les jetons `terracotta`, `bark`… sont
  remappés). `--color-bark` vaut désormais l'encre : `ring-1 ring-bark` dessine
  un contour autocollant. Sur fond Tomate, le texte est **encre** (le blanc
  n'est pas assez contrasté) ; pour du texte tomate sur fond clair, utiliser
  `text-terracotta-deep`. Les halos flous décoratifs sont masqués en CSS. Les
  illustrations de catégories (`public/categories/`) sont encore dans l'ancien
  style.

### Grand ménage du code

- **Ce qui change** : suppression du code jamais utilisé (composants `Badge` et
  `Card`, fonctions d'administration en double avec la console de la vitrine,
  abonnement/désabonnement social, édition de réponse aux avis, bascule de
  favori côté service, `CONTACT_EMAIL`, images du modèle Vite, fichier vide
  `recettes-cuisine@0.0.0`), dépendance `@vercel/speed-insights` retirée
  (jamais importée). Avertissement de lint corrigé dans `RecipesPage`. Ajout
  d'une « Carte du code » dans `CLAUDE.md`.
- **Pourquoi** : rendre le dépôt plus lisible — moins de fausses pistes en
  cherchant où vit une fonctionnalité.
- **À savoir** : aucun changement visible pour l'utilisateur. Les fonctions
  retirées restent dans l'historique git si une fonctionnalité doit revenir.

### Importer une recette en collant son texte

- **Ce qui change** : la barre d'import de « Ajouter une recette » a deux onglets : « Depuis un lien » (existant) et « Coller le texte ». On colle une recette copiée d'un site, d'un message ou de ses notes ; titre, description, personnes, temps de préparation et de cuisson, ingrédients et étapes remplissent le formulaire, à relire avant d'enregistrer. Le texte de la barre passe au vouvoiement, comme le reste du carnet.
- **Pourquoi** : étape 3 du plan « Les Carnets 2027 ». Beaucoup de recettes ne sont pas sur un site lisible par l'import par lien (message d'un proche, note, PDF). Les applis de référence proposent toutes ce copier-coller ; ici, c'est gratuit et sans serveur.
- **À savoir** : analyse locale et prudente (`src/lib/recipeTextImport.ts`, testée) : sections « Ingrédients » / « Préparation » / « Étapes » reconnues, puces et numéros retirés, et sans sections, une ligne qui commence par une quantité est rangée en ingrédient. L'import depuis une **photo** demanderait un service payant de lecture d'image : décision laissée à l'étape 4.

## 2026-12-15

### Mode cuisine : minuteur fiable et sonore, ingrédients de l'étape, mise en place

- **Ce qui change** : dans « Lancer la recette », (1) le minuteur **continue quand on change d'étape** (il indique « · étape 3 » s'il vient d'une autre étape), (2) il se cale sur l'heure réelle et **sonne et vibre** à la fin, (3) les ingrédients cités dans l'étape sont mis en avant (« Pour cette étape : 250 g de farine, 4 œufs » et repère « Étape » dans la liste), (4) chaque ingrédient se coche quand il est prêt, (5) on change d'étape en glissant le doigt ou avec les flèches du clavier.
- **Pourquoi** : étape 3 du plan « Les Carnets 2027 ». Défaut constaté : passer à l'étape suivante **effaçait le minuteur en cours**, et sa fin était muette — or on ne regarde pas l'écran quand on cuisine. Le décompte prenait aussi du retard quand le téléphone mettait la page en veille.
- **À savoir** : un seul minuteur à la fois (en lancer un nouveau remplace l'ancien). Le son peut être bloqué par le navigateur tant qu'on n'a pas touché la page ; la vibration n'existe pas sur iPhone. Repérage des ingrédients volontairement prudent (`src/lib/stepIngredients.ts`, testé) : mot principal de l'ingrédient, singulier/pluriel, sans accents.

## 2026-12-15

### Nouvelle page « Avis »

- **Ce qui change** : une page `/avis`, accessible par « Donner mon avis » dans le pied de page : nature du retour (problème, idée, j'aime bien, autre), note facultative de 1 à 5, message (brouillon gardé 12 h), e-mail facultatif pour obtenir une réponse.
- **Pourquoi** : le suivi d'erreurs dit ce qui plante ; seuls les avis disent ce qui manque ou déçoit. Décision : une page par carnet plutôt qu'une seule sur la vitrine, pour qu'on puisse réagir là où on est.
- **À savoir** : les avis vont dans la table partagée `feedback` — **la migration 0021 (dépôt vitrine-carnet) doit être exécutée dans Supabase**, sinon l'envoi échoue avec un message d'erreur (le texte saisi est conservé). Seul le chemin de la page d'origine est enregistré, jamais les paramètres d'URL. `src/lib/feedbackRules.ts` est identique dans les trois carnets : le modifier partout à la fois.


### Tri « Riches en protéines » et accueil depuis le Carnet de sport

- **Ce qui change** : la page Recettes propose un tri « Riches en protéines » (estimation par portion). Un lien `?tri=proteines` l'active d'office ; avec `&source=sport`, un message félicite la séance et explique le tri.
- **Pourquoi** : deuxième pont entre les carnets — après une grosse séance, le Carnet de sport propose un dîner de récupération.
- **À savoir** : les protéines sont estimées à partir des ingrédients reconnus ; une recette dont moins de la moitié des ingrédients est reconnue passe en fin de liste pour ne pas mettre en avant un chiffre douteux (`src/lib/proteinSort.ts`).


## 2026-12-15

### « Courses faites ? » envoie la dépense au Carnet de budget

- **Ce qui change** : dès qu'au moins un article est coché, la liste de courses propose de saisir le montant du ticket puis « Noter dans mon budget ». Le Carnet de budget s'ouvre (nouvel onglet) sur une dépense « Courses » pré-remplie, à valider.
- **Pourquoi** : premier pont entre les carnets (étape 2 du plan « Les Carnets 2027 ») : ce qu'on cuisine se retrouve dans ce qu'on dépense, sans double saisie.
- **À savoir** : les recettes n'écrivent rien dans les tables du budget — c'est voulu (le budget recalcule lui-même les soldes). Le format du lien est décrit dans `src/lib/budgetLink.ts` et lu côté budget par `src/lib/transactionPrefill.ts` : les deux doivent évoluer ensemble.


## 2026-09-04

### Les erreurs rencontrées ne disparaissent plus dans le vide

- **Ce qui change** : les erreurs non rattrapées (plantage de rendu, promesse
  rejetée, erreur globale) sont remontées vers la table `client_errors` du
  socle. L'`ErrorBoundary`, qui écrivait jusqu'ici dans une console que
  personne ne lit, les signale désormais vraiment. La logique anti-inondation est couverte par 7 tests.
- **Pourquoi** : un incident chez un utilisateur n'était connu que s'il prenait
  la peine d'écrire — ou jamais.
- **À savoir** : actif **en production uniquement**. Trois garde-fous : la
  remontée n'échoue jamais bruyamment (un problème de journalisation ne doit
  pas devenir un problème d'application), les doublons et le débit sont
  plafonnés (un composant qui plante en boucle n'enverra qu'**une** erreur),
  et seul le **chemin** de la page est transmis — jamais les paramètres d'URL,
  qui peuvent contenir des jetons. Nécessite la migration `0020`.

### Lint nettoyé et rendu bloquant

- **Ce qui change** : les 7 erreurs de lint sont traitées — cinq en supprimant des états dérivés (amis, collections, auteurs se déduisent au lieu d'être vidés depuis un effet), une en lisant l'état initial de la bannière d'installation au lieu de le poser depuis un effet, une documentée comme exception. Le lint passe de « informatif » à **bloquant** en CI :
  une PR qui en réintroduit une ne peut plus être fusionnée.
- **Pourquoi** : ces erreurs `react-hooks` signalaient de vrais motifs fragiles
  (états dérivés stockés inutilement, ref écrite pendant le rendu). Et un lint
  qu'on ignore ne sert à rien.
- **À savoir** : les rares exceptions restantes sont **annotées avec leur
  justification** dans le code — restauration d'un brouillon qui dépend de
  données chargées après coup, et champ éditable qu'on ne peut pas dériver.

### Le planning de repas et l'historique suivent enfin votre compte

- **Ce qui change** : le planning de la semaine et l'historique « déjà
  cuisiné » sont désormais rattachés au compte. Rempli sur le téléphone, le
  planning apparaît sur l'ordinateur ; vider le cache du navigateur ne l'efface
  plus. L'affichage reste instantané : on écrit d'abord localement, la
  synchronisation suit.
- **Pourquoi** : le planning est une fonctionnalité **payante** qui ne tenait
  pas la promesse « un compte, partout » — et une donnée qui ne vivait que dans
  le navigateur pouvait disparaître sans recours.
- **À savoir** : à la première connexion, un planning déjà présent dans le
  navigateur est **poussé vers le compte** (rien n'est perdu) ; si le compte a
  déjà un planning, c'est lui qui fait foi. La synchronisation est **créneau par
  créneau** : deux appareils qui modifient des repas différents ne s'écrasent
  pas. Si la lecture du compte échoue, on ne pousse rien et on garde la copie
  locale, pour ne jamais effacer sur la foi d'une information incomplète.
  Nécessite la migration `0018` (dépôt vitrine).

### Un abonné payant ne peut plus être bloqué par une panne de lecture

- **Ce qui change** : `getSubscription()` distingue désormais **« lecture
  réussie »** de **« lecture en échec »** (au lieu de renvoyer `null` dans les
  deux cas) et réessaie deux fois avant d'abandonner. La décision d'accès passe
  par une fonction pure, `decideEntitlement()`, qui **laisse entrer** quand
  l'abonnement n'a pas pu être lu, et se rabat sur le dernier statut connu
  mémorisé localement. Couverte par 11 tests unitaires.
- **Pourquoi** : une simple coupure réseau suffisait à faire passer un client
  qui paie pour un non-abonné ; l'essai étant terminé, il se retrouvait devant
  l'écran « essai terminé », dehors.
- **À savoir** : principe retenu — **on ne verrouille jamais sur un doute**.
  L'entitlement expose un indicateur `degraded` quand la décision repose sur ce
  repli, pour permettre plus tard un bandeau discret plutôt qu'un mur.

### Intégration continue (CI)

- **Ce qui change** : ajout d'un workflow GitHub Actions qui, sur chaque PR et
  sur `main`, installe les dépendances, passe le lint, lance les tests et vérifie que le
  build compile. Un second job **refuse toute PR qui touche à `src/` ou
  `supabase/` sans mettre à jour `CHANGELOG.md`**.
- **Pourquoi** : aucun dépôt n'avait de CI — rien n'empêchait de fusionner une
  PR qui casse le build, et la main courante ne tenait que par la discipline.
- **À savoir** : le lint est **non bloquant** pour l'instant (`continue-on-error`),
  car il remonte des erreurs préexistantes. Le rendre bloquant une fois
  celles-ci corrigées, en retirant cette ligne du workflow.

### Mise en place de la main courante

- **Ce qui change** : ajout de ce `CHANGELOG.md` et d'un `CLAUDE.md` qui fixe
  les règles de travail du dépôt (dont l'obligation de tenir ce journal).
- **Pourquoi** : garder une trace précise des décisions, afin qu'une session
  future — sans le contexte de celle qui a fait le changement — sache ce qui a
  déjà été fait et pourquoi.

### Audit technique : ouverture des tickets

- **Ce qui change** : les constats de l'audit sont désormais suivis en issues
  (#27 entitlement, #28 planning non synchronisé, #29 CI et lint).
- **À savoir** : le socle (SSO, paiement, entitlement) est **déjà construit** —
  ne pas le proposer comme « à faire ». Voir le tableau de bord
  [vitrine-carnet#10](https://github.com/Lacharrogne/vitrine-carnet/issues/10).

## 2026-09-03

### Vrai README (#26)

- **Ce qui change** : le README d'exemple généré par Vite est remplacé par une
  vraie présentation du carnet (stack, démarrage, fonctionnalités, conventions).
- **Pourquoi** : le dépôt ne documentait rien de son propre contenu.

### Retrait de la config de paiement morte (#25)

- **Ce qui change** : suppression de `LEMONSQUEEZY`, `IS_BILLING_CONFIGURED` et
  `buildCheckoutUrl()`, qui n'étaient plus ni importés ni appelés.
- **Pourquoi** : ils portaient un **prix obsolète** (5,99 € au lieu de 3,99 €),
  alors que le checkout est centralisé sur le Hub de la vitrine.
- **À savoir** : la seule source de vérité des prix est `src/config.ts` du dépôt
  vitrine-carnet. Ne pas réintroduire de prix ici.

### L'invite d'installation ne s'affichait pas sur PC (#24)

- **Ce qui change** : `beforeinstallprompt` est désormais capté dès le
  chargement du module (`src/lib/installPrompt.ts`), et non plus dans un
  `useEffect`.
- **Pourquoi** : sur ordinateur, l'événement se déclenche **avant** le montage
  du composant React — le listener le ratait, et la bannière « Installer
  l'application » n'apparaissait jamais.

## 2026-09-01

### Fenêtres in-app à la place des boîtes natives (#23)

- **Ce qui change** : les `window.confirm` / `prompt` sont remplacés par un
  `DialogProvider` (fenêtres stylées, accessibles, basées sur des promesses).
- **Pourquoi** : les boîtes natives du navigateur étaient laides et cassaient
  l'identité visuelle du carnet.

## 2026-08-30 → 08-31

### Mobile : fin du scroll horizontal et du dézoom (#20, #21, #22)

- **Ce qui change** : `grid-cols-1` appliqué à toutes les grilles mono-colonne,
  notamment le planning et le menu Outils.
- **Pourquoi** : une grille sans colonnes définies laisse son contenu déborder
  (« grid blowout ») ; la page devenait plus large que l'écran et le navigateur
  dézoomait, rendant les éléments illisibles.
- **À savoir** : garde-fou permanent — ne jamais laisser un `grid` nu.

### Mobile : fondu en haut du menu ouvert (#19)

- **Ce qui change** : dégradé en haut du menu déroulant.
- **Pourquoi** : un bouton apparaissait coupé net sous l'en-tête.

## 2026-08-29

### Encoche et barre d'accueil iOS (#18)

- **Ce qui change** : `viewport-fit=cover` et prise en compte des `safe-area`.
- **Pourquoi** : l'en-tête et la barre du bas passaient sous l'encoche iPhone.

## 2026-08-28

### L'app devient installable (#17)

- **Ce qui change** : icônes 192/512 + maskable, `apple-touch-icon` opaque,
  raccourcis dans le manifest, bannière « Installer l'application ».
- **Pourquoi** : permettre d'ajouter le carnet à l'écran d'accueil comme une
  vraie application.

## 2026-08-27

### Mobile : le menu ouvert remplit l'écran (#16)

- **Pourquoi** : le contenu de la page débordait derrière le menu.

## 2026-08-23

### Pied de page aligné sur la suite (#15)

- **Ce qui change** : colonne « Les Carnets » et icônes emoji, identiques aux
  autres carnets.

## 2026-08-22

### Accueil connecté et améliorations recettes (#13, #14)

- **Ce qui change** : refonte premium de l'accueil connecté (deux colonnes,
  carte « On cuisine quoi ? », repas du jour, courses) ; suppression de
  brouillon, floutage de la nutrition sur les cartes, reconnaissance
  d'ingrédients élargie.
