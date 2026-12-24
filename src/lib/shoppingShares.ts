import { fetchListShares } from '../services/shoppingShares'
import { getListOwner, isInviteCode, parseInvitePath, type ListShare } from './listSharing'

/**
 * Avec qui la liste de courses est partagée. Relu avant chaque lecture de la
 * liste, gardé sur l'appareil pour la retrouver sans réseau.
 */
type SharingState = {
  shares: ListShare[]
  /** `false` tant que la migration 0032 n'est pas passée : rien n'est proposé. */
  isAvailable: boolean
  /** Invitation ouverte par un lien, à accepter ou refuser. */
  invite: string | null
}

const INVITE_KEY = 'cr-list-invite'
const copyKey = (userId: string) => `cr-shopping-shares:${userId}`

const storage = {
  get(key: string) {
    try {
      return window.localStorage.getItem(key)
    } catch {
      return null
    }
  },
  set(key: string, value: string | null) {
    try {
      if (value === null) window.localStorage.removeItem(key)
      else window.localStorage.setItem(key, value)
    } catch {
      // Stockage indisponible : l'état vaut pour cette visite.
    }
  },
}

/**
 * Lu au chargement : sans session, la page de connexion remplace l'adresse et le
 * lien serait perdu.
 */
function captureInvite(): string | null {
  const code = parseInvitePath(window.location.pathname)
  if (code) {
    storage.set(INVITE_KEY, code)
    window.history.replaceState(window.history.state, '', '/shopping-list')
    return code
  }
  const kept = storage.get(INVITE_KEY)
  return isInviteCode(kept) ? kept : null
}

let state: SharingState = {
  shares: [],
  isAvailable: false,
  invite: typeof window === 'undefined' ? null : captureInvite(),
}
let openedFor: string | null = null
const listeners = new Set<() => void>()

function change(next: Partial<SharingState>) {
  state = { ...state, ...next }
  listeners.forEach((listener) => listener())
}

export const getSharing = () => state

export function subscribeSharing(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** Reprend ce que l'appareil sait déjà ; `null` à la déconnexion. */
export function openSharing(userId: string | null) {
  openedFor = userId
  let shares: ListShare[] = []
  try {
    if (userId) shares = (JSON.parse(storage.get(copyKey(userId)) ?? '[]') as ListShare[]) ?? []
  } catch {
    // Copie illisible : elle sera relue.
  }
  change({ shares, isAvailable: false })
}

/** Lève une erreur sans réseau : on garde alors le dernier partage connu. */
export async function refreshSharing(userId: string): Promise<void> {
  const shares = await fetchListShares()
  if (userId !== openedFor) return
  if (state.isAvailable === (shares !== null) && JSON.stringify(shares ?? []) === JSON.stringify(state.shares)) return
  storage.set(copyKey(userId), shares?.length ? JSON.stringify(shares) : null)
  change({ shares: shares ?? [], isAvailable: shares !== null })
}

export function forgetSharing(userId: string) {
  storage.set(copyKey(userId), null)
}

export function forgetInvite() {
  storage.set(INVITE_KEY, null)
  change({ invite: null })
}

/** À qui appartient la liste de cette personne, d'après le dernier partage connu. */
export const currentListOwner = (userId: string) => getListOwner(userId, state.shares)
