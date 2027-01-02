import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

import { useDialogs } from '../../context/dialogContext'
import { signalAlarm } from '../../lib/alarm'
import { fitSession, forgetCookingSession, loadCookingSession, saveCookingSession, timerToShow } from '../../lib/cookingSession'
import { tickTimers } from '../../lib/cookingTimers'
import { formatTimerTime } from '../../lib/stepTimers'
import { useToast } from '../../context/useToast'
import { getStepCount } from '../../services/recipes'

/**
 * Recette en cours, visible depuis les autres pages : temps restant, sonnerie,
 * et retour à l'étape où l'on s'était arrêté.
 */
export default function CookingResumeBar() {
  const { pathname } = useLocation()
  const { confirm } = useDialogs()
  const { showToast } = useToast()
  const [session, setSession] = useState(() => loadCookingSession())
  const [path, setPath] = useState(pathname)

  // La page de la recette écrit la session : on la relit à chaque changement de page.
  if (path !== pathname) {
    setPath(pathname)
    setSession(loadCookingSession())
  }

  const isRecipePage = session !== null && pathname === `/recipes/${session.recipeId}`
  const isRunning =
    session !== null && !isRecipePage && session.timers.some((timer) => timer.endsAt !== null)

  useEffect(() => {
    if (!isRunning) return
    const intervalId = window.setInterval(() => {
      const current = loadCookingSession()
      if (!current) {
        setSession(null)
        return
      }
      const { timers, finished } = tickTimers(current.timers, Date.now())
      const next = { ...current, timers }
      if (finished.length > 0) {
        saveCookingSession(next)
        signalAlarm()
      }
      setSession(next)
    }, 1000)
    return () => window.clearInterval(intervalId)
  }, [isRunning])

  // Supprimée ou redevenue privée ailleurs : on ne propose pas de la reprendre.
  const shownId = session && !isRecipePage && pathname !== '/auth' ? session.recipeId : null
  useEffect(() => {
    if (shownId === null) return
    let ignore = false
    getStepCount(Number(shownId))
      .then((stepCount) => {
        const current = loadCookingSession()
        if (ignore || current?.recipeId !== shownId) return
        if (stepCount === null) {
          forgetCookingSession(shownId)
          setSession(null)
          showToast({ message: 'Cette recette n’est plus disponible.', tone: 'info' })
          return
        }
        const fitted = fitSession(current, stepCount)
        if (fitted === current) return
        saveCookingSession(fitted)
        setSession(fitted)
      })
      .catch(() => {
        // Compte injoignable : on ne sait pas, la reprise reste proposée.
      })
    return () => {
      ignore = true
    }
  }, [shownId, pathname, showToast])

  if (!session || shownId === null) return null

  const timer = timerToShow(session.timers)
  const status = !timer
    ? `Étape ${session.stepIndex + 1} sur ${session.stepCount}`
    : timer.remaining === 0
      ? `${timer.label} : c’est prêt !`
      : `${timer.label} : reste ${formatTimerTime(timer.remaining)}`

  const stop = async () => {
    if (timer) {
      const ok = await confirm({
        title: 'Arrêter cette recette ?',
        message: 'Les minuteurs en cours seront arrêtés.',
        confirmLabel: 'Arrêter',
        cancelLabel: 'Continuer',
        tone: 'danger',
      })
      if (!ok) return
    }
    saveCookingSession(null)
    setSession(null)
  }

  return (
    <div className="fixed bottom-24 left-4 right-4 z-[80] flex items-center gap-2 rounded-3xl border border-espresso bg-honey py-2 pl-4 pr-2 text-espresso shadow-md print:hidden sm:left-6 sm:right-auto sm:max-w-md lg:bottom-6">
      <Link to={`/recipes/${session.recipeId}`} className="min-w-0 flex-1">
        <span className="block truncate text-sm font-black">{session.title}</span>
        <span className="block truncate text-sm font-semibold tabular-nums" role={timer?.remaining === 0 ? 'alert' : undefined}>
          {status}
        </span>
      </Link>
      <Link to={`/recipes/${session.recipeId}`} className="pop-btn pop-btn-secondary shrink-0">
        Reprendre
      </Link>
      <button
        type="button"
        onClick={() => void stop()}
        aria-label="Arrêter cette recette"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl font-black hover:bg-white/60"
      >
        ×
      </button>
    </div>
  )
}
