/**
 * Liste du compte (courses) utilisable sans réseau. Même moteur que dans le
 * carnet de sport, avec en plus les lignes numérotées par la base.
 *
 * Deux choses sont gardées sur l'appareil, par personne : la dernière liste lue
 * sur le compte, et les changements qui n'ont pas pu partir. L'écran montre la
 * première corrigée par les seconds. Un changement est rangé **avant** d'être
 * envoyé : fermer l'appli pendant l'envoi ne le perd pas.
 *
 * Seul un réseau absent met un changement en attente. Une valeur refusée par la
 * base est signalée tout de suite, comme en ligne.
 */

/** Un identifiant négatif est provisoire : la base donnera le vrai à l'envoi. */
type Item = { id: number }
/** Dernière version voulue de chaque ligne ; `null` = supprimée. */
type Waiting<T> = Record<string, T | null>

export type SaveResult = 'sent' | 'waiting'
export type ListStatus = { waiting: number; refused: number }

type OfflineListOptions<T extends Item> = {
  name: string
  /** Lit le compte ; lève une erreur si la lecture échoue. */
  load: (userId: string) => Promise<T[]>
  /**
   * Écrit ces lignes et supprime ces identifiants ; lève une erreur en cas
   * d'échec. Rend les lignes créées, rangées par identifiant provisoire.
   */
  send: (changed: T[], removedIds: number[], userId: string) => Promise<Record<string, T>>
  compare: (a: T, b: T) => number
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  isOnline?: () => boolean
  /** Au-delà, on n'attend plus la réponse du compte : le changement partira plus tard. */
  patienceMs?: number
}

/** La base a répondu et refuse la valeur : réessayer plus tard n'y changera rien. */
export function isRefused(error: unknown): boolean {
  const code = String((error as { code?: unknown } | null)?.code ?? '')
  return /^((2[23]|42)[0-9A-Z]{3}|PGRST[12]\d\d)$/.test(code)
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export function applyWaiting<T extends Item>(items: T[], waiting: Waiting<T>): T[] {
  const known = new Set(items.map((item) => item.id))
  const added = Object.values(waiting).filter((item): item is T => item !== null && !known.has(item.id))
  const kept = items.flatMap((item) => {
    if (!(item.id in waiting)) return [item]
    const changed = waiting[item.id]
    return changed ? [changed] : []
  })
  return [...added, ...kept]
}

/** Lignes modifiées et supprimées entre deux états affichés. */
function changesBetween<T extends Item>(previous: T[], next: T[]): Waiting<T> {
  const before = new Map(previous.map((item) => [item.id, item]))
  const after = new Set(next.map((item) => item.id))
  const changes: Waiting<T> = {}
  for (const item of next) if (!same(before.get(item.id), item)) changes[item.id] = item
  for (const item of previous) if (!after.has(item.id)) changes[item.id] = null
  return changes
}

export function createOfflineList<T extends Item>(options: OfflineListOptions<T>) {
  const { name, load, send, compare, patienceMs = 6_000 } = options
  const storage = () => options.storage ?? window.localStorage
  const isOnline = options.isOnline ?? (() => navigator.onLine)

  let userId: string | null = null
  let confirmed: T[] | null = null
  /** Lignes refusées par la base, avec sa réponse. */
  const refused = new Map<string, unknown>()
  /** Identifiant provisoire → identifiant donné par la base. */
  const realIds = new Map<string, number>()
  /** Change à chaque envoi : une lecture commencée avant serait déjà périmée. */
  let writes = 0
  let sending: Promise<void> | null = null
  /** Plusieurs écrans suivent la liste (page, bandeau). */
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((listener) => listener())

  const copyKey = (owner: string) => `cr-${name}-copy:${owner}`
  const waitingKey = (owner: string) => `cr-${name}-waiting:${owner}`

  const read = <Value>(key: string): Value | null => {
    try {
      return JSON.parse(storage().getItem(key) ?? 'null') as Value | null
    } catch {
      return null
    }
  }

  const readWaiting = (owner: string) => read<Waiting<T>>(waitingKey(owner)) ?? {}

  /** Relu juste avant d'écrire : un autre onglet a pu y ranger autre chose. */
  const editWaiting = (owner: string, edit: (waiting: Waiting<T>) => void): boolean => {
    const waiting = readWaiting(owner)
    edit(waiting)
    try {
      if (Object.keys(waiting).length === 0) storage().removeItem(waitingKey(owner))
      else storage().setItem(waitingKey(owner), JSON.stringify(waiting))
      return true
    } catch {
      return false
    }
  }

  const keepCopy = (owner: string, items: T[]) => {
    confirmed = items
    try {
      storage().setItem(copyKey(owner), JSON.stringify(items))
    } catch {
      // Plus de place : une copie périmée serait trompeuse, on l'enlève.
      try {
        storage().removeItem(copyKey(owner))
      } catch {
        // Stockage indisponible : la liste vaut pour cette visite.
      }
    }
  }

  const sendBatch = async (owner: string, batch: Waiting<T>) => {
    const ids = Object.keys(batch)
    const changed = Object.values(batch).filter((item): item is T => item !== null)
    writes += 1
    const removedIds = ids.filter((id) => batch[id] === null).map(Number)
    const created = await send(changed, removedIds, owner)
    writes += 1
    for (const [id, item] of Object.entries(created)) realIds.set(id, item.id)
    ids.forEach((id) => refused.delete(id))
    editWaiting(owner, (waiting) => {
      // Modifiée pendant l'envoi : la nouvelle version doit encore partir.
      for (const id of ids) {
        if (!(id in waiting)) continue
        const newer = waiting[id]
        const isSent = same(newer, batch[id])
        if (isSent || created[id]) delete waiting[id]
        if (!isSent && created[id]) {
          waiting[created[id].id] = newer && { ...newer, id: created[id].id }
        }
      }
    })
    const sent: Waiting<T> = {}
    for (const id of ids) {
      if (created[id]) sent[created[id].id] = created[id]
      else sent[id] = batch[id]
    }
    if (owner === userId && confirmed) keepCopy(owner, applyWaiting(confirmed, sent))
  }

  const sendAll = async (owner: string) => {
    const batch = readWaiting(owner)
    const ids = Object.keys(batch)
    if (ids.length === 0) return
    try {
      await sendBatch(owner, batch)
    } catch (error) {
      if (!isRefused(error)) throw error
      if (ids.length === 1) {
        refused.set(ids[0], error)
        return
      }
      // Une ligne refusée ne doit pas retenir les autres.
      for (const id of ids) {
        try {
          await sendBatch(owner, { [id]: batch[id] })
        } catch (single) {
          if (!isRefused(single)) throw single
          refused.set(id, single)
        }
      }
    }
  }

  /** Un seul envoi à la fois : deux versions d'une séance ne se croisent jamais. */
  const sendWaiting = (owner: string): Promise<void> => {
    const previous = sending ?? Promise.resolve()
    const current: Promise<void> = previous
      .catch(() => undefined)
      .then(() => sendAll(owner))
      .finally(() => {
        if (sending === current) sending = null
        if (owner === userId) notify()
      })
    sending = current
    return current
  }

  const withPatience = <Value>(task: Promise<Value>): Promise<Value> => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const tooLong = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new TypeError('Failed to fetch (délai dépassé)')), patienceMs)
    })
    return Promise.race([task, tooLong]).finally(() => clearTimeout(timer))
  }

  const view = () =>
    userId ? applyWaiting(confirmed ?? [], readWaiting(userId)).sort(compare) : []

  return {
    /** Ouvre la copie de cette personne ; `false` si elle n'a jamais été lue ici. */
    open(owner: string): boolean {
      if (owner !== userId) refused.clear()
      userId = owner
      confirmed = read<T[]>(copyKey(owner))
      return confirmed !== null
    },
    close() {
      userId = null
      confirmed = null
      refused.clear()
    },
    get: view,
    /** La liste de cette personne a déjà été lue ici. */
    hasCopy: () => confirmed !== null,
    /** Envoie ce qui attend, puis relit le compte ; lève une erreur sans réseau. */
    async refresh(): Promise<void> {
      const owner = userId
      if (!owner) return
      if (Object.keys(readWaiting(owner)).length > 0) await sendWaiting(owner)
      for (;;) {
        const before = writes
        const items = await load(owner)
        if (owner !== userId) return
        if (before !== writes) continue
        keepCopy(owner, items)
        notify()
        return
      }
    },
    /**
     * Enregistre le passage de `previous` à `next`. Rend `waiting` si le réseau
     * manque ; lève une erreur si la base refuse, ou si rien n'a pu être gardé.
     */
    async save(previous: T[], next: T[]): Promise<SaveResult> {
      const owner = userId
      if (!owner) throw new Error(`${name} : aucun compte ouvert`)
      const batch: Waiting<T> = {}
      for (const [id, item] of Object.entries(changesBetween(previous, next))) {
        // L'écran peut encore montrer l'identifiant provisoire d'une ligne partie.
        const realId = realIds.get(id)
        if (realId === undefined) batch[id] = item
        else batch[realId] = item && { ...item, id: realId }
      }
      const ids = Object.keys(batch)
      if (ids.length === 0) return 'sent'

      const earlier = readWaiting(owner)
      ids.forEach((id) => refused.delete(id))
      const isKept = editWaiting(owner, (waiting) => Object.assign(waiting, batch))

      if (!isKept) {
        // Rien ne peut être rangé ici : seul un envoi réussi compte.
        await withPatience(sendBatch(owner, batch))
        return 'sent'
      }
      notify()
      if (!isOnline()) return 'waiting'

      try {
        await withPatience(sendWaiting(owner))
      } catch {
        return 'waiting'
      }
      const rejected = ids.filter((id) => refused.has(id))
      if (rejected.length === 0) return 'sent'

      // Refusé : la saisie reste à l'écran, on remet ce qui attendait avant.
      const error = refused.get(rejected[0])
      editWaiting(owner, (waiting) => {
        for (const id of rejected) {
          refused.delete(id)
          if (id in earlier) waiting[id] = earlier[id]
          else delete waiting[id]
        }
      })
      throw error
    },
    status(): ListStatus {
      const ids = userId ? Object.keys(readWaiting(userId)) : []
      return { waiting: ids.length, refused: ids.filter((id) => refused.has(id)).length }
    },
    subscribe(next: () => void) {
      listeners.add(next)
      return () => void listeners.delete(next)
    },
    /** Déconnexion : la copie s'efface, ce qui n'est pas parti reste. */
    forget(owner: string) {
      try {
        storage().removeItem(copyKey(owner))
      } catch {
        // Stockage indisponible : il n'y avait rien à effacer.
      }
    },
  }
}
