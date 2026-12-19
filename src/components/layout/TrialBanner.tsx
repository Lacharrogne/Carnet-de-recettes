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
    <div className="border-b border-honey/30 bg-honey-soft print:hidden">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2 text-sm">
        <span className="text-base" aria-hidden="true">
          {isExpired ? '⏳' : '🎁'}
        </span>

        <p className="min-w-0 flex-1 font-semibold text-honey-deep">
          {isExpired
            ? 'Votre essai gratuit est terminé.'
            : isEnding
              ? `Plus que ${daysLeft} jour${daysLeft > 1 ? 's' : ''} d’essai : abonnez-vous pour garder votre carnet.`
              : `Essai gratuit : il vous reste ${daysLeft} jour${daysLeft > 1 ? 's' : ''}.`}
        </p>

        <a
          href={SUBSCRIPTION_HUB_URL}
          className="shrink-0 rounded-full bg-terracotta px-4 py-1.5 font-bold text-espresso shadow-soft transition hover:bg-orange-400"
        >
          {isExpired || isEnding ? "S'abonner" : "Voir l'offre"}
        </a>

        {!isEnding && (
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Masquer ce bandeau"
          className="shrink-0 rounded-full px-2 py-1 font-bold text-honey-deep/70 transition hover:bg-honey/20 hover:text-honey-deep"
        >
          ✕
        </button>
        )}
      </div>
    </div>
  )
}
