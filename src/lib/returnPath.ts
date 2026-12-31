/**
 * Page demandée avant la connexion, gardée dans l'adresse (`/auth?retour=…`)
 * pour y revenir ensuite. Fichier identique dans les recettes et le sport ; le
 * budget garde l'adresse de la page, il n'en a pas besoin.
 */

/** Un lien est une donnée externe : seule une page de ce carnet est acceptée, sinon l'accueil. */
export function readReturnPath(search: string): string {
  const wanted = new URLSearchParams(search).get('retour')
  if (!wanted) return '/'
  try {
    const here = 'https://carnet.invalid'
    const { origin, pathname, search: query, hash } = new URL(wanted, here)
    if (!wanted.startsWith('/') || origin !== here || pathname.startsWith('//')) return '/'
    return pathname === '/auth' ? '/' : pathname + query + hash
  } catch {
    return '/'
  }
}

/** Inscription et connexion qui ramènent à `from`. */
export function authLinks(from: string) {
  const back = from === '/' ? '' : `retour=${encodeURIComponent(from)}`
  return {
    signUp: `/auth?inscription${back && `&${back}`}`,
    signIn: back ? `/auth?${back}` : '/auth',
  }
}
