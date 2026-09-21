# DESIGN.md — Carnet de recettes

Extrait de la production le 2026-09-21 depuis `https://recettes.lescarnets.app/`.
Toute valeur ci-dessous est relevée **verbatim** dans le CSS ou le HTML livrés.
Rien n'est estimé depuis une capture d'écran. Les sources sont listées en fin de
document ; ce qui n'était pas citable a été coupé.

---

## Couleurs

Six couleurs portent la marque. Le nombre de références est compté dans
`index-ByRb4kic.css` (`var(--color-X)`), ce qui donne la hiérarchie réelle
d'usage — pas une intention.

| Nom | Hex | Rôle | S'appuie sur |
|---|---|---|---|
| **Terracotta** | `#c2683d` | Action principale, accents, `theme-color` | `--color-white` en texte |
| **Terracotta profond** | `#a8552f` | Survol de l'action principale | `--color-white` en texte |
| **Terracotta clair** | `#f3dac8` | Fond d'action secondaire | `--color-terracotta-deep` en texte |
| **Blanc chaud** | `#fffcf7` | Texte sur terracotta, fond de carte | terracotta, espresso |
| **Écorce** | `#e7d7c4` | Bordures de cartes et de champs | sur papier ou carte |
| **Espresso** | `#2b1f18` | Texte courant | sur papier, carte, blanc chaud |

**Appuis secondaires**, cités mais moins portants : miel `#d99a4e`
(13 références), sauge `#7e8a5a` (5), papier `#fbf6ee`, cacao `#4a372c`,
noisette `#6f5747`.

**Paires vérifiées dans le composant `Button`** :

- Primaire : `bg-terracotta` + `text-white` → `#c2683d` sur `#fffcf7`
- Survol : `bg-terracotta-deep` → `#a8552f`
- Secondaire : `bg-terracotta-soft` + `text-terracotta-deep` → `#f3dac8` / `#a8552f`

> **Toujours** écrire le texte des boutons pleins en `--color-white` (`#fffcf7`),
> jamais en `#ffffff` pur : la marque n'emploie aucun blanc froid.
>
> **Jamais** d'ombre noire. La couleur d'ombre du site est le brun `#432c1e` et
> `#785032` (voir Ombres). Une ombre neutre casse la chaleur du papier.

---

## Typographie

Trois familles sont **réellement téléchargées** (woff2, depuis la feuille
Google Fonts appelée dans le `<head>`) :

| Famille | Graisses servies | Statut réel |
|---|---|---|
| **Mulish** | 400, 500, 600, 700, 800 | Police de base de tout le site |
| **Fraunces** | 400, 500, 600, 700, 900 | Appliquée uniquement via `.font-display` |
| **Caveat** | 500, 600, 700 | **Téléchargée mais jamais appliquée** |

### Deux rôles en service

1. **Texte courant — Mulish.** Posée globalement par `@layer theme`
   (`font-family: var(--font-sans)`). Pile déclarée :
   `"Mulish", "Segoe UI", system-ui, -apple-system, sans-serif`.
2. **Titrage — Fraunces.** Appliquée seulement par la classe utilitaire
   `.font-display`. Pile déclarée :
   `"Fraunces", "Georgia", "Times New Roman", serif`.

### Deux défauts constatés en production

> **Jamais `font-black` (900) sur du texte en Mulish.** Le `<h1>` de l'accueil
> porte `font-black`, mais la requête Google ne charge Mulish qu'en 400→800.
> Le navigateur **synthétise** donc un faux gras, plus lourd et moins net que
> le vrai. **Toujours** plafonner Mulish à `font-extrabold` (800), ou passer le
> titre en Fraunces, qui dispose bien d'un 900.

> **Fraunces est une option, pas une règle.** `.font-display` est opt-in, et le
> titre phare du site — « Les recettes de la maison, toujours sous la main. » —
> ne la porte pas : il s'affiche en Mulish. Décider explicitement : soit tous
> les `h1`/`h2` prennent `.font-display`, soit la marque assume le sans-serif
> et Fraunces disparaît.

> **Caveat ne sert à rien aujourd'hui.** Trois graisses sont téléchargées à
> chaque visite sans qu'aucune règle CSS ni aucun composant ne l'emploie.
> **Soit** lui donner un rôle défini (une note manuscrite, un accent unique),
> **soit** la retirer de la requête Google Fonts.

---

## Espacement, rayons, ombres

**Espacement** — base `--spacing: .25rem` (4 px). Les paliers réellement les
plus fréquents dans les utilitaires produits sont les multiples **4, 5, 6, 8,
10 et 12**, soit 16, 20, 24, 32, 40 et 48 px.

> **Toujours** composer les marges sur ces multiples de 4 px. **Jamais** de
> valeur en dur hors de l'échelle.

**Rayons** — quatre valeurs déclarées :

| Jeton | Valeur | Usage |
|---|---|---|
| `--radius-card` | `1.5rem` (24 px) | Cartes — le rayon signature |
| `--radius-xl` | `2rem` (32 px) | Grands blocs |
| `--radius-2xl` | `2.5rem` (40 px) | Panneaux pleine largeur |
| `--radius-md` | `.375rem` (6 px) | Petits contrôles |

> **Toujours** arrondir une carte à 24 px minimum. Le carnet n'a pas d'angle
> vif : un rayon inférieur à `--radius-md` est hors marque.

**Ombres** — trois niveaux, tous teintés brun :

| Niveau | Valeur relevée |
|---|---|
| Discret | `0 1px 2px #432c1e0d` |
| Carte | `0 2px 4px #432c1e0a, 0 14px 30px -14px #7850322e` |
| Soulevé | `0 6px 12px #432c1e12, 0 24px 48px -18px #78503242` |

> **Toujours** teinter l'ombre en `#432c1e` (proche) et `#785032` (portée).
> **Jamais** `rgba(0,0,0,…)` : c'est le seul écart qui fait « générique ».

---

## Voix et ton

Dérivés de titres réellement présents dans les fragments de production :

1. `<h1>` « Les recettes de la maison, toujours sous la main. » — *HomePage*
2. `<h1>` « Trouver une recette » — *RecipesPage*
3. `<h2 class="font-display">` « Commencez votre carnet de cuisine aujourd'hui » — *HomePage*
4. `<h2>` « On mélange les idées » — *HomePage*
5. « Un planning de la semaine sans prise de tête » — *HomePage*

### Ce que ces phrases ont en commun

**Le bénéfice domestique, pas la fonctionnalité.** Aucun titre ne nomme une
fonction. « Toujours sous la main », « sans prise de tête » décrivent le
soulagement obtenu, jamais le mécanisme.

> **Toujours** écrire le titre du point de vue de la soirée qu'il sauve.
> **Jamais** « Gestion des recettes » ni « Planificateur de repas ».

**Le vocabulaire de la maison.** *maison*, *carnet*, *cuisine*, *famille*
reviennent partout ; aucun terme d'application. Le produit se nomme lui-même
« carnet », jamais « app » ni « plateforme ».

> **Toujours** dire *le carnet*. **Jamais** *l'application*, *l'outil*, *la
> plateforme*.

**La phrase courte, ponctuée comme on parle.** Le `h1` phare porte un point
final — rare sur un titre — et une virgule de respiration. « On mélange les
idées » emploie le *on* familier.

> **Toujours** lire le titre à voix haute avant de le valider ; s'il ne se dit
> pas à table, le réécrire. **Jamais** de titre de plus de deux propositions.

**Le vouvoiement, avec une exception assumée.** Les titres vouvoient
(« Commencez votre carnet »). Le tutoiement n'apparaît que dans les aides de
recherche (« retrouve rapidement… », *RecipesPage*).

> **Toujours** vouvoyer dans les titres et les appels à l'action.
> **À savoir** : le tutoiement subsiste sur la page Recettes. C'est une
> incohérence réelle, à trancher — pas un style à imiter.

---

## Où chaque valeur a été trouvée

**Couleurs** — bloc `:root` de `/assets/index-ByRb4kic.css` (à partir de
l'octet 1828). Déclarations : `--color-terracotta:#c2683d`,
`--color-terracotta-deep:#a8552f`, `--color-terracotta-soft:#f3dac8`,
`--color-white:#fffcf7`, `--color-bark:#e7d7c4`, `--color-espresso:#2b1f18`,
`--color-honey:#d99a4e`, `--color-sage:#7e8a5a`, `--color-paper:#fbf6ee`,
`--color-cacao:#4a372c`, `--color-hazel:#6f5747`, `--color-stone-950:#241a14`.
`#c2683d` est confirmé une seconde fois par
`<meta name="theme-color" content="#c2683d">` dans le HTML en production.

**Paires de boutons** — `/assets/Button-DLT7Rkyy.js` :
`bg-terracotta text-white … hover:bg-terracotta-deep` et
`bg-terracotta-soft text-terracotta-deep`.

**Polices chargées** — `<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@500;600;700&family=Fraunces:opsz,wght@9..144,400;…;9..144,900&family=Mulish:wght@400;500;600;700;800&display=swap">`
dans le `<head>` de `https://recettes.lescarnets.app/`. La feuille servie
contient **52 `@font-face`**, tous en `woff2` : Mulish 400–800, Fraunces
400/500/600/700/900, Caveat 500/600/700.

**Application des polices** — `/assets/index-ByRb4kic.css` :
`--font-sans` déclarée à l'octet 1840, `--font-display` à l'octet 5923 ;
`@layer theme` applique `var(--font-sans)` (octet 5330) et la règle
`.font-display` applique `var(--font-display)` (octet 59927).

**Graisse 900** — `.font-black{font-weight:var(--font-weight-black)}` et
`--font-weight-black:900` dans le même CSS ; le `h1` d'accueil porte
`text-3xl font-black … text-stone-950` dans `/assets/HomePage-DDqbh6PV.js`.

**Espacement, rayons, ombres** — même CSS : `--spacing:.25rem`,
`--radius-card:1.5rem`, `--radius-xl:2rem`, `--radius-2xl:2.5rem`,
`--radius-md:.375rem` ; valeurs `--tw-shadow` relevées telles quelles.

**Titres** — fragments chargés à la demande, extraits de la table
`__vite__mapDeps` du bundle : `/assets/HomePage-DDqbh6PV.js` et
`/assets/RecipesPage-nNCnbpZo.js`.

---

## Ce qui a été coupé, faute de source

- **Aucune page marque ou presse n'existe.** `/presse` et `/brand` renvoient
  `200` uniquement par le routage SPA (toute URL sert `index.html`) ; le site
  vitrine `lescarnets.app` renvoie `404` sur `/presse` et `/marque`.
- **Aucune ombre nommée** (`--shadow-soft`, `--shadow-card`) n'existe dans le
  CSS livré : seules les valeurs composées ci-dessus sont observables.
- **Aucun jeton `--font-hand`** dans le CSS de production, et aucune occurrence
  de « Caveat » dans le CSS ni dans le JavaScript livrés.
- **Aucune échelle typographique de marque** n'est déclarée : les tailles
  viennent des utilitaires Tailwind par défaut, sans surcharge propre au
  carnet. Rien à citer, donc rien affirmé.
