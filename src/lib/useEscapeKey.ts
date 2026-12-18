import { useEffect, useRef } from 'react'

/**
 * Ferme une fenêtre ou un tiroir avec la touche Échap, tant que `active` est
 * vrai. La dernière version de `onEscape` est toujours utilisée.
 */
export function useEscapeKey(onEscape: () => void, active = true) {
  const handlerRef = useRef(onEscape)

  useEffect(() => {
    handlerRef.current = onEscape
  }, [onEscape])

  useEffect(() => {
    if (!active) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') handlerRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [active])
}
