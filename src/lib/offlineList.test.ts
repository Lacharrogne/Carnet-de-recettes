import { beforeEach, describe, expect, it } from 'vitest'

import { createOfflineList } from './offlineList'

type Row = { id: number; text: string; checked: boolean }

/** Un compte qui numérote ses lignes, et un réseau débranchable. */
let account: Row[]
let online: boolean
/** L'envoi arrive, mais la réponse se perd. */
let losesAnswer: boolean
let stored: Map<string, string>
let nextId: number

const openApp = () => {
  const list = createOfflineList<Row>({
    name: 'test',
    load: async () => {
      if (!online) throw new TypeError('Failed to fetch')
      return account.map((row) => ({ ...row }))
    },
    send: async (changed, removedIds) => {
      if (!online) throw new TypeError('Failed to fetch')
      const created: Record<string, Row> = {}
      for (const row of changed) {
        if (row.id < 0) {
          const saved = account.find((item) => item.text === row.text) ?? { ...row, id: nextId++ }
          if (!account.includes(saved)) account.push(saved)
          saved.checked = row.checked
          created[row.id] = { ...saved }
        } else {
          account = account.map((item) => (item.id === row.id ? { ...row } : item))
        }
      }
      account = account.filter((item) => !removedIds.includes(item.id))
      if (losesAnswer) throw new TypeError('Failed to fetch')
      return created
    },
    compare: (a, b) => a.text.localeCompare(b.text),
    isOnline: () => online,
    patienceMs: 30,
    storage: {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => void stored.set(key, value),
      removeItem: (key) => void stored.delete(key),
    },
  })
  list.open('a')
  return list
}

beforeEach(() => {
  account = [
    { id: 1, text: 'lait', checked: false },
    { id: 2, text: 'pain', checked: false },
  ]
  online = true
  losesAnswer = false
  stored = new Map()
  nextId = 10
})

const check = (list: ReturnType<typeof openApp>, id: number) => {
  const current = list.get()
  return list.save(current, current.map((row) => (row.id === id ? { ...row, checked: true } : row)))
}
const add = (list: ReturnType<typeof openApp>, text: string, id: number) =>
  list.save(list.get(), [{ id, text, checked: false }, ...list.get()])

describe('createOfflineList', () => {
  it('coche tout de suite, avant même la réponse', async () => {
    const list = openApp()
    await list.refresh()
    const saving = check(list, 1)
    expect(list.get().find((row) => row.id === 1)?.checked).toBe(true)
    expect(await saving).toBe('sent')
    expect(account[0].checked).toBe(true)
  })

  it('garde plusieurs coches rapides sans réseau, puis les envoie après réouverture', async () => {
    await openApp().refresh()
    online = false
    const list = openApp()
    void check(list, 1)
    void check(list, 2)
    expect(list.get().every((row) => row.checked)).toBe(true)
    online = true
    const again = openApp()
    await again.refresh()
    expect(account.every((row) => row.checked)).toBe(true)
    expect(again.status().waiting).toBe(0)
  })

  it('remplace l’identifiant provisoire d’un article ajouté', async () => {
    const list = openApp()
    await list.refresh()
    expect(await add(list, 'beurre', -5)).toBe('sent')
    expect(list.get().map((row) => row.id)).toEqual([10, 1, 2])
  })

  it('un article ajouté, coché puis envoyé n’est créé qu’une fois', async () => {
    const list = openApp()
    await list.refresh()
    const before = list.get()
    const shown = [{ id: -5, text: 'beurre', checked: false }, ...before]
    await list.save(before, shown)
    // L'écran montrait encore l'identifiant provisoire.
    await list.save(shown, shown.map((row) => (row.id === -5 ? { ...row, checked: true } : row)))
    expect(account.filter((row) => row.text === 'beurre')).toEqual([
      { id: 10, text: 'beurre', checked: true },
    ])
    expect(list.status().waiting).toBe(0)
  })

  it('ne double pas un article dont la réponse s’est perdue', async () => {
    const list = openApp()
    await list.refresh()
    losesAnswer = true
    expect(await add(list, 'beurre', -5)).toBe('waiting')
    losesAnswer = false
    await list.refresh()
    expect(account.filter((row) => row.text === 'beurre')).toHaveLength(1)
    expect(list.get()).toHaveLength(3)
  })

  it('un article ajouté puis retiré sans réseau ne laisse rien', async () => {
    const list = openApp()
    await list.refresh()
    online = false
    await add(list, 'beurre', -5)
    await list.save(list.get(), list.get().filter((row) => row.id !== -5))
    online = true
    await list.refresh()
    expect(account.map((row) => row.text)).toEqual(['lait', 'pain'])
    expect(list.status().waiting).toBe(0)
  })
})
