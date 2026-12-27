import { beforeEach, describe, expect, it } from 'vitest'

import { createAccountSync } from './accountSync'

type State = Record<string, number>
type Op = { key: string; value: number | null }

const diff = (previous: State, next: State): Op[] => [
  ...Object.keys(next)
    .filter((key) => previous[key] !== next[key])
    .map((key) => ({ key, value: next[key] })),
  ...Object.keys(previous)
    .filter((key) => !(key in next))
    .map((key) => ({ key, value: null })),
]
const apply = (state: State, { key, value }: Op): State => {
  const next = { ...state }
  if (value === null) delete next[key]
  else next[key] = value
  return next
}

/** Un téléphone (copie locale, stockage) et des comptes, réseau débranchable. */
let local: State
let accounts: Record<string, State>
let online: boolean
let stored: Map<string, string>

const openApp = () =>
  createAccountSync<State, Op>({
    storageKey: 'test',
    read: () => local,
    write: (state) => {
      local = state
    },
    fetch: async (userId) => (online ? { ...(accounts[userId] ?? {}) } : null),
    send: async (userId, op) => {
      if (online) accounts[userId] = apply(accounts[userId] ?? {}, op)
      return online
    },
    diff,
    apply,
    merge: (base, mine, remote) => diff(base, mine).reduce(apply, remote),
    isEmpty: (state) => Object.keys(state).length === 0,
    storage: {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => void stored.set(key, value),
    },
  })

beforeEach(() => {
  local = {}
  accounts = {}
  online = true
  stored = new Map()
})

describe('createAccountSync', () => {
  it('envoie un changement fait en ligne', async () => {
    const app = openApp()
    await app.setUser('a')
    local = { lundi: 1 }
    await app.localChanged()
    expect(accounts.a).toEqual({ lundi: 1 })
  })

  it('garde un changement fait pendant la première lecture du compte', async () => {
    accounts.a = { mardi: 2 }
    const app = openApp()
    const connection = app.setUser('a')
    await Promise.resolve()
    local = { lundi: 1 }
    void app.localChanged()
    await connection
    await app.localChanged()
    expect(local).toEqual({ lundi: 1, mardi: 2 })
    expect(accounts.a).toEqual({ lundi: 1, mardi: 2 })
  })

  it('renvoie un changement fait sans réseau, même après avoir fermé l’appli', async () => {
    accounts.a = { lundi: 1, mardi: 2 }
    const app = openApp()
    await app.setUser('a')
    online = false
    local = { lundi: 5 }
    await app.localChanged()
    expect(accounts.a).toEqual({ lundi: 1, mardi: 2 })

    // Un autre appareil ajoute autre chose pendant ce temps.
    accounts.a = { ...accounts.a, jeudi: 9 }
    online = true
    await openApp().setUser('a')
    expect(accounts.a).toEqual({ lundi: 5, jeudi: 9 })
    expect(local).toEqual({ lundi: 5, jeudi: 9 })
  })

  it('garde un changement fait en ouvrant l’appli sans réseau', async () => {
    accounts.a = { lundi: 1 }
    await openApp().setUser('a')
    online = false
    const app = openApp()
    await app.setUser('a')
    local = { ...local, mardi: 3 }
    await app.localChanged()
    online = true
    await app.refresh(() => true)
    expect(accounts.a).toEqual({ lundi: 1, mardi: 3 })
  })

  it('reprend ce qu’un autre appareil a supprimé', async () => {
    accounts.a = { lundi: 1, mardi: 2 }
    const app = openApp()
    await app.setUser('a')
    accounts.a = { mardi: 2 }
    await app.refresh(() => true)
    expect(local).toEqual({ mardi: 2 })
  })

  it('ne remplace rien à l’écran si la personne est en train de s’en servir', async () => {
    const app = openApp()
    await app.setUser('a')
    accounts.a = { lundi: 1 }
    await app.refresh(() => false)
    expect(local).toEqual({})
  })

  it('fait rejoindre le compte vide à ce qui a été noté avant l’inscription', async () => {
    local = { lundi: 1 }
    await openApp().setUser('a')
    expect(accounts.a).toEqual({ lundi: 1 })
  })

  it('n’envoie jamais les données d’une personne vers le compte d’une autre', async () => {
    accounts.a = { lundi: 1 }
    const app = openApp()
    await app.setUser('a')
    await app.setUser(null)
    await app.setUser('b')
    expect(accounts.b).toBeUndefined()
    expect(local).toEqual({})
    expect(accounts.a).toEqual({ lundi: 1 })
  })
})
