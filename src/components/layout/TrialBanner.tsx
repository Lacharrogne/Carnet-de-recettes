import { useEffect, useState } from 'react'

import { useAuth } from '../../context/useAuth'
import { useEntitlement } from '../../lib/useEntitlement'
import { SUBSCRIPTION_HUB_URL } from '../../config/subscription'
import { TRIAL_ENDING_DAYS } from '../../lib/reminders'

const DISMISS_KEY = 'recettes-trial-banner-dismissed'

/**
 * Bandeau discret rappelant l'essai gratuit (ou sa fin) aux utilisateurs non
 * abonnés, avec un lien vers la page d'abonnement. Les abonnés (payants ou
 * accès offert) ne le voient jamais. Masquable pour la session.
 */
export default function TrialBanner() {
  const { user } = useAuth()
  const { status, daysLeft, loading } = useEntitlement()

  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    let ignore = false

    async function readDismissed() {
      let value = false

      try {
        value = sessionStorage.getItem(DISMISS_KEY) === '1'
      } catch {
        // sessionStorage indisponible : on laisse la valeur par défaut (visible).
      }

      if (!ignore) {
        setDismissed(value)
      }
    }

    void readDismissed()

    return () => {
      ignore = true
    }
  }, [])

  if (!user || loading) {
    return null
  }

  if (status !== 'trialing' && status !== 'expired') {
    return null
  }

  const isExpired = status === 'expired'
  // Derniers jours d'essai : message plus direct, et plus masquable.
  const isEnding = !isExpired && daysLeft <= TRIAL_ENDING_DAYS

  if (dismissed && !isEnding) {
    return null
  }

  function handleDismiss() {
    setDismissed(true)

    try {
      sessionStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // sessionStorage indisponible : on masque juste pour l'affichage courant.
    }
  }

  return (
    <section aria-label="Essai gratuit" className="mx-auto max-w-6xl px-4 pt-5 md:px-8 print:hidden">
      <div className={`pop-trial mb-0 ${isEnding || isExpired ? 'is-ending' : ''}`}>
        <span className="text-lg" aria-hidden="true">
          {isExpired ? '⏳' : '🎁'}
        </span>

        <p className="min-w-0 flex-1">
          {isExpired
            ? 'Votre essai gratuit est terminé.'
            : isEnding
              ? `Plus que ${daysLeft} jour${daysLeft > 1 ? 's' : ''} d’essai : abonnez-vous pour garder votre carnet.`
              : `Essai gratuit : il vous reste ${daysLeft} jour${daysLeft > 1 ? 's' : ''}.`}
        </p>

        <a
          href={SUBSCRIPTION_HUB_URL}
          className="pop-btn pop-btn-primary pop-btn-sm shrink-0"
        >
          {isExpired || isEnding ? "S'abonner" : "Voir l'offre"}
        </a>

        {!isEnding && (
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Masquer ce bandeau"
          className="shrink-0 rounded-full px-2 py-1 font-bold text-stone-500 transition hover:bg-stone-100 hover:text-stone-900"
        >
          ✕
        </button>
        )}
      </div>
    </section>
  )
}
