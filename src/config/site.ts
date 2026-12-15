/**
 * Liens transverses de l'écosystème « Les Carnets ».
 *
 * Toute la partie commerciale (offre, abonnement, paiement) est gérée par la
 * VITRINE, pas dans l'application. Les boutons « Premium / Tarifs » de l'app
 * renvoient donc vers cette vitrine.
 *
 * Domaine réel de la vitrine « Les Carnets ».
 */
export const VITRINE_URL = 'https://lescarnets.app'

/** Lien direct vers la section tarifs/offre de la vitrine. */
export const VITRINE_PRICING_URL = `${VITRINE_URL}/#tarifs`

/** Carnet de budget : les courses faites peuvent y être notées en dépense. */
export const BUDGET_APP_URL = 'https://budget.lescarnets.app'
