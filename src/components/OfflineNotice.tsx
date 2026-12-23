import { useEffect, useState, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'

import { isNetworkDown, subscribeNetwork } from '../lib/networkState'
import { shoppingList } from '../lib/shoppingSync'

/** Prévient que l'écran montre une copie, ou que des courses attendent de partir. */
export default function OfflineNotice() {
  const { pathname } = useLocation()
  const isOffline = useSyncExternalStore(subscribeNetwork, isNetworkDown)
  const [{ waiting, refused }, setStatus] = useState(() => shoppingList.status())

  useEffect(() => shoppingList.subscribe(() => setStatus(shoppingList.status())), [])

  if (!isOffline && refused === 0) return null

  let detail = 'Vous voyez la dernière copie de vos recettes.'
  if (refused > 0) {
    detail = 'Une ligne de votre liste de courses a été refusée par votre compte. Supprimez-la puis ajoutez-la de nouveau.'
  } else if (waiting > 0) {
    detail = `Votre liste de courses est gardée sur cet appareil (${waiting} changement${waiting > 1 ? 's' : ''} à envoyer).`
  } else if (pathname === '/shopping-list') {
    detail = 'Vous pouvez cocher et ajouter des articles : l’envoi se fera au retour du réseau.'
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pt-5 md:px-8 print:hidden">
      <p
        role="status"
        className="rounded-2xl border border-bark bg-amber-100 px-4 py-3 text-sm font-semibold leading-6 text-espresso"
      >
        <span className="font-black">{isOffline ? 'Pas de réseau. ' : 'Envoi impossible. '}</span>
        {detail}
      </p>
    </div>
  )
}
