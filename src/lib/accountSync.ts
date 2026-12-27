/**
 * Synchronisation d'une donnée gardée sur l'appareil avec le compte.
 *
 * L'écran écrit d'abord sur l'appareil ; ici, on envoie les différences. Le
 * dernier état **confirmé** par le compte est gardé sur l'appareil : ce qui n'a
 * pas pu partir (réseau coupé, appli fermée) se retrouve donc par simple
 * comparaison, même des jours plus tard, et repart sans écraser ce qu'un autre
 * appareil a fait entre-temps.
 *
 * Fichier identique dans les carnets de recettes et de sport.
 */

export type AccountSyncOptions<State, Op> = {
  /** Clé locale du dernier état confirmé. */
  storageKey: string
  read: () => State
  /** Remplace la copie locale (et prévient l'écran). */
  write: (state: State) => void
  /** Lit le compte ; `null` si la lecture a échoué. */
  fetch: (userId: string) => Promise<State | null>
  /** Envoie un changement ; `false` s'il n'est pas passé. */
  send: (userId: string, op: Op) => Promise<boolean>
  diff: (previous: State, next: State) => Op[]
  apply: (state: State, op: Op) => State
  /** Reporte sur `remote` ce qui a changé sur l'appareil depuis `base`. */
  merge: (base: State, local: State, remote: State) => State
  isEmpty: (state: State) => boolean
  /** La copie locale, jamais rattachée à un compte, peut-elle rejoindre celui-ci ? */
  canAdopt?: () => boolean
  storage?: Pick<Storage, 'getItem' | 'setItem'>
}

type Confirmed<State> = { userId: string; state: State }

export function createAccountSync<State, Op>(options: AccountSyncOptions<State, Op>) {
  const { storageKey, read, write, fetch, send, diff, apply, merge, isEmpty } = options
  let currentUserId: string | null = null
  let confirmed: State | null = null
  /** Empêche l'écho : une écriture venue du compte ne repart pas vers lui. */
  let applyingRemote = false
  /** Une étape à la fois : deux envois ne se croisent jamais. */
  let queue: Promise<void> = Promise.resolve()

  const storage = () => options.storage ?? window.localStorage

  const readConfirmed = (): Confirmed<State> | null => {
    try {
      return JSON.parse(storage().getItem(storageKey) ?? 'null') as Confirmed<State> | null
    } catch {
      return null
    }
  }

  const confirm = (userId: string, state: State) => {
    confirmed = state
    try {
      storage().setItem(storageKey, JSON.stringify({ userId, state }))
    } catch {
      // Stockage indisponible : l'état confirmé vaut pour cette visite.
    }
  }

  const run = (task: () => Promise<void>) => {
    queue = queue.then(task).catch((error) => console.error('accountSync', storageKey, error))
    return queue
  }

  /** Envoie ce qui diffère ; un échec reste à envoyer pour la prochaine fois. */
  const push = async (userId: string) => {
    if (userId !== currentUserId || confirmed === null) return
    for (const op of diff(confirmed, read())) {
      const isSent = await send(userId, op)
      if (userId !== currentUserId) return
      if (isSent) confirm(userId, apply(confirmed, op))
    }
  }

  /** Relit le compte, y reporte les changements en attente, puis les envoie. */
  const pull = async (userId: string, isIdle: () => boolean) => {
    if (userId !== currentUserId) return
    const before = read()
    const remote = await fetch(userId)
    // Lecture impossible : on ne décide rien sur une information incomplète.
    if (remote === null || userId !== currentUserId || !isIdle()) return

    const local = read()
    const isUnclaimed = readConfirmed() === null && (options.canAdopt?.() ?? true)
    const next =
      confirmed !== null
        ? merge(confirmed, local, remote)
        : isUnclaimed && isEmpty(remote)
          ? local
          : // Première lecture de ce compte : ce que la personne a changé pendant qu'elle attendait.
            merge(before, local, remote)

    confirm(userId, remote)
    if (diff(local, next).length > 0) {
      applyingRemote = true
      try {
        write(next)
      } finally {
        applyingRemote = false
      }
    }
    await push(userId)
  }

  return {
    /** Connexion, déconnexion ou changement de compte. */
    setUser(userId: string | null) {
      if (userId === currentUserId) return queue
      currentUserId = userId
      const saved = userId ? readConfirmed() : null
      confirmed = saved && saved.userId === userId ? saved.state : null
      return userId ? run(() => pull(userId, () => true)) : queue
    },
    /** Le compte de cette personne a déjà été lu au moins une fois ici. */
    isReady: (userId: string) => userId === currentUserId && confirmed !== null,
    /** La copie locale vient de changer. */
    localChanged() {
      const userId = currentUserId
      if (applyingRemote || !userId) return queue
      return run(() => push(userId))
    },
    /** Retour dans l'appli ou du réseau. */
    refresh(isIdle: () => boolean) {
      const userId = currentUserId
      if (!userId) return queue
      return run(async () => {
        await push(userId)
        await pull(userId, isIdle)
      })
    },
  }
}
