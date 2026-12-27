/**
 * Identifiants lus dans l'adresse d'une page. Un lien coupé ou mal recopié n'est
 * pas une panne : on répond « introuvable » sans interroger la base, qui
 * refuserait la demande et la ferait remonter comme une erreur.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Personne ou collection. */
export function isUuid(value: string): boolean {
  return UUID.test(value)
}

/** Recette : un entier positif. */
export function isRowId(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0
}
