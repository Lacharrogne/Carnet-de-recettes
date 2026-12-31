import { describe, expect, it } from 'vitest'

import { authLinks, readReturnPath } from './returnPath'

const back = (path: string) => readReturnPath(`?retour=${encodeURIComponent(path)}`)

describe('retour à la page demandée', () => {
  it('garde la page, ses filtres et son ancre', () => {
    expect(back('/planning')).toBe('/planning')
    expect(back('/recipes/12?portions=4#etapes')).toBe('/recipes/12?portions=4#etapes')
    expect(readReturnPath('?inscription&retour=%2Fplanning')).toBe('/planning')
  })

  it('sans page demandée, ou pour la connexion elle-même, mène à l’accueil', () => {
    expect(readReturnPath('')).toBe('/')
    expect(readReturnPath('?inscription')).toBe('/')
    expect(back('/auth?retour=/planning')).toBe('/')
  })

  it.each([
    'https://exemple.fr', '//exemple.fr', '/\\exemple.fr', '/\t/exemple.fr', '/.//exemple.fr', 'javascript:alert(1)', 'planning', '///',
  ])('refuse de sortir du carnet : %j', (path) => {
    expect(back(path)).toBe('/')
  })

  it('les deux liens ramènent au même endroit', () => {
    for (const from of ['/planning', '/recipes/12?a=1&b=2']) {
      const { signUp, signIn } = authLinks(from)
      expect(readReturnPath(new URL(signUp, 'https://a.fr').search)).toBe(from)
      expect(readReturnPath(new URL(signIn, 'https://a.fr').search)).toBe(from)
      expect(new URL(signUp, 'https://a.fr').searchParams.has('inscription')).toBe(true)
      expect(new URL(signIn, 'https://a.fr').searchParams.has('inscription')).toBe(false)
    }
    expect(authLinks('/')).toEqual({ signUp: '/auth?inscription', signIn: '/auth' })
  })
})
