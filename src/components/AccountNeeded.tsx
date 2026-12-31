import { Link } from 'react-router-dom'

import { authLinks } from '../lib/returnPath'

/**
 * Page ou geste qui demande un compte : dit pourquoi, propose de le créer ou de
 * se connecter, puis ramène à `from`. Identique dans les recettes et le sport.
 */
export function AccountNeeded({ reason, from }: { reason: string; from: string }) {
  const { signUp, signIn } = authLinks(from)
  return (
    <section className="pop-card mx-auto max-w-2xl p-6 text-center md:p-8">
      <p className="text-4xl" aria-hidden="true">
        📔
      </p>
      <h1 className="mt-3 text-2xl text-slate-900 md:text-3xl">{reason}</h1>
      <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-slate-600">
        Il faut un compte pour garder ce que vous notez ici. L’essai dure 14 jours, sans carte
        bancaire. Après connexion, vous reviendrez ici.
      </p>
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link to={signUp} className="pop-btn pop-btn-primary pop-btn-lg">
          Créer mon carnet
        </Link>
        <Link to={signIn} className="pop-btn pop-btn-primary pop-btn-lg">
          J’ai déjà un compte
        </Link>
      </div>
    </section>
  )
}
