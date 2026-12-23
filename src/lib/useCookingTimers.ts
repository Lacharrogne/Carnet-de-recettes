import { useCallback, useEffect, useRef, useState } from 'react'
import { signalAlarm } from './alarm'
import { adjustTimer, createTimer, tickTimers, toggleTimer, type CookingTimer } from './cookingTimers'

/** Minuteurs du mode cuisine : l'horloge tourne tant qu'il y en a un en marche, même écran fermé. */
export function useCookingTimers() {
  const [timers, setTimers] = useState<CookingTimer[]>([])
  const latest = useRef(timers)
  const nextId = useRef(1)
  const isRunning = timers.some((timer) => timer.endsAt !== null)

  const apply = useCallback((next: CookingTimer[]) => {
    latest.current = next
    setTimers(next)
  }, [])

  useEffect(() => {
    if (!isRunning) return
    const tick = () => {
      const { timers: next, finished } = tickTimers(latest.current, Date.now())
      apply(next)
      if (finished.length > 0) signalAlarm()
    }
    const intervalId = window.setInterval(tick, 500)
    return () => window.clearInterval(intervalId)
  }, [isRunning, apply])

  const change = (id: number, update: (timer: CookingTimer) => CookingTimer) =>
    apply(latest.current.map((timer) => (timer.id === id ? update(timer) : timer)))

  /** Remplace tous les minuteurs (recette reprise, ou aucune). */
  const restore = useCallback(
    (saved: CookingTimer[]) => {
      nextId.current = Math.max(0, ...saved.map((timer) => timer.id)) + 1
      apply(saved)
    },
    [apply],
  )

  return {
    timers,
    start(label: string, seconds: number, stepIndex: number | null) {
      apply([...latest.current, createTimer(nextId.current++, label, seconds, stepIndex, Date.now())])
    },
    toggle: (id: number) => change(id, (timer) => toggleTimer(timer, Date.now())),
    adjust: (id: number, delta: number) => change(id, (timer) => adjustTimer(timer, delta, Date.now())),
    remove: (id: number) => apply(latest.current.filter((timer) => timer.id !== id)),
    restore,
  }
}

export type CookingTimersControls = ReturnType<typeof useCookingTimers>
