import type { PageTitle } from './pageTitle'

export const SITE_NAME = 'Carnet de recettes'

/** Une page de plus dans `App.tsx` : l'ajouter ici (test). Jamais de pseudo ni de donnée personnelle. */
export const PAGE_TITLES: Record<string, PageTitle> = {
  '/': 'Accueil',
  '/recipes': 'Toutes les recettes',
  '/recipes/:id': ['Recette', '{nom}'],
  '/recipes/:id/edit': ['Modifier la recette', 'Modifier «\u00a0{nom}\u00a0»'],
  '/frigo': 'Mon frigo',
  '/auth': ['Connexion', '{nom}'],
  '/shopping-list': 'Liste de courses',
  '/rejoindre/:code': 'Rejoindre une liste de courses',
  '/users/:userId': 'Profil public',
  '/admin': 'Administration',
  '/ideas': 'Boîte à idées',
  '/tools': 'Outils',
  '/avis': 'Votre avis',
  '/premium': 'Abonnement',
  '/profile': 'Mon profil',
  '/add-recipe': 'Ajouter une recette',
  '/my-recipes': 'Mes recettes',
  '/favorites': 'Mes favoris',
  '/planning': 'Planning des repas',
  '/collections': 'Mes collections',
  '/collections/:id': ['Collection', '{nom}'],
  '/social': 'Découvrir',
}
