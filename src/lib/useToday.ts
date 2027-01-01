import { useSyncExternalStore } from 'react'

import { dayKeyOf } from './weeklyPlanner'

// Une appli laissée ouverte la nuit change de jour quand on y revient.
function subscribe(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange)
  window.addEventListener('focus', onChange)
  return () => {
    document.removeEventListener('visibilitychange', onChange)
    window.removeEventListener('focus', onChange)
  }
}

/** Le jour de la semaine, à jour même si la page reste ouverte. */
export const useToday = () => useSyncExternalStore(subscribe, () => dayKeyOf(new Date()))
