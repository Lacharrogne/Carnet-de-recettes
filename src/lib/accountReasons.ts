/** Pourquoi une page ou un geste demande un compte. Une page de plus : l'ajouter ici. */
const REASONS: [prefix: string, reason: string][] = [
  ['/planning', 'Créez votre carnet pour préparer vos repas de la semaine'],
  ['/shopping-list', 'Créez votre carnet pour tenir votre liste de courses'],
  ['/frigo', 'Créez votre carnet pour cuisiner avec ce qu’il reste dans votre frigo'],
  ['/add-recipe', 'Créez votre carnet pour noter vos recettes'],
  ['/my-recipes', 'Créez votre carnet pour noter vos recettes'],
  ['/favorites', 'Créez votre carnet pour garder vos recettes favorites'],
  ['/collections', 'Créez votre carnet pour ranger vos recettes par collections'],
  ['/profile', 'Créez votre carnet pour choisir votre pseudo et votre photo'],
  // Gestes faits sur une fiche de recette.
  ['/note', 'Créez votre carnet pour écrire une note sur cette recette'],
  ['/copie', 'Créez votre carnet pour copier cette recette et l’adapter'],
  ['/abonnement-profil', 'Créez votre carnet pour suivre ceux des autres'],
  ['/avis-recette', 'Créez votre carnet pour donner votre avis sur cette recette'],
]

export function accountReason(path: string): string {
  if (/^\/recipes\/[^/]+\/edit$/.test(path)) return 'Créez votre carnet pour noter vos recettes'
  const known = REASONS.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`))
  return known?.[1] ?? 'Cette page demande un compte'
}

/** Écran qui explique, puis ramène à `from` : pour un geste fait hors de la page réservée. */
export const askAccount = (reason: string, from: string) =>
  `/auth?${new URLSearchParams({ pour: reason, retour: from })}`
