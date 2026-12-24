import { describe, expect, it } from 'vitest'

import {
  buildInviteUrl,
  getListOwner,
  getListPeople,
  joinNames,
  parseInvitePath,
  shareRefusal,
  type ListShare,
} from './listSharing'

const CODE = '0123456789abcdef0123456789abcdef'
const shares: ListShare[] = [
  { ownerId: 'lea', memberId: 'tom', ownerEmail: 'lea@exemple.fr', memberEmail: 'tom@exemple.fr' },
  { ownerId: 'lea', memberId: 'zoe', ownerEmail: 'lea@exemple.fr', memberEmail: null },
]

describe('lien d’invitation', () => {
  it('se relit tel qu’il a été créé', () => {
    const url = new URL(buildInviteUrl('https://recettes.exemple.fr/', CODE))
    expect(url.href).toBe(`https://recettes.exemple.fr/rejoindre/${CODE}`)
    expect(parseInvitePath(url.pathname)).toBe(CODE)
    expect(parseInvitePath(`/rejoindre/${CODE.toUpperCase()}/`)).toBe(CODE)
  })

  it('ignore les autres chemins', () => {
    for (const path of ['/', '/recipes', '/rejoindre/', '/rejoindre/abc', `/rejoindre/${CODE}zz`]) {
      expect(parseInvitePath(path)).toBeNull()
    }
  })
})

describe('liste utilisée', () => {
  it('est celle de la personne qui a invité, sinon la sienne', () => {
    expect(getListOwner('tom', [shares[0]])).toBe('lea')
    expect(getListOwner('lea', shares)).toBe('lea')
    expect(getListOwner('seul', [])).toBe('seul')
  })

  it('nomme les autres personnes', () => {
    expect(joinNames(getListPeople('lea', shares).names)).toBe('tom et une autre personne')
    expect(getListPeople('tom', [shares[0]])).toMatchObject({ names: ['lea'], members: [] })
    expect(getListPeople('seul', []).joined).toBeNull()
    expect(joinNames(['a', 'b', 'c'])).toBe('a, b et c')
  })
})

describe('refus', () => {
  it('explique ceux prévus par la base, pas les autres', () => {
    expect(shareRefusal({ message: 'invitation_invalide' })).toMatch(/plus valable/)
    expect(shareRefusal(new TypeError('Failed to fetch'))).toBeNull()
    expect(shareRefusal(null)).toBeNull()
  })
})
