import { useCallback, useMemo, useSyncExternalStore } from 'react'

/**
 * Affiche une donnée gardée sur l'appareil et suit ses changements.
 *
 * `useState` + `useEffect` ne suffit pas : un changement arrivé entre le premier
 * affichage et la mise à l'écoute passerait inaperçu, et l'écran garderait
 * l'ancienne version. `useSyncExternalStore` relit la donnée à ce moment-là.
 *
 * Fichier identique dans les carnets de recettes et de sport.
 */
export function useStoredValue<T>(changeEvent: string, read: () => T): T {
  const subscribe = useCallback(
    (onChange: () => void) => {
      window.addEventListener(changeEvent, onChange)
      window.addEventListener('storage', onChange)
      return () => {
        window.removeEventListener(changeEvent, onChange)
        window.removeEventListener('storage', onChange)
      }
    },
    [changeEvent],
  )
  const text = useSyncExternalStore(subscribe, () => JSON.stringify(read()))
  return useMemo(() => JSON.parse(text) as T, [text])
}
