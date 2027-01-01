import { describe, expect, it } from 'vitest'

import type { Recipe } from '../types/recipe'
import { discover, publicBio, publicName } from './discover'

const recipe = (id: number, userId: string | null, status: Recipe['status'] = 'published') =>
  ({ id, userId, status, title: `Recette ${id}` }) as Recipe

describe('discover', () => {
  it('ne montre que les auteurs d’une recette partagée avec tout le monde', () => {
    const { latest, authors, total } = discover([
      recipe(9, 'prive', 'draft'),
      recipe(8, 'amis', 'friends'),
      recipe(7, 'paul'),
      recipe(6, 'julie'),
      recipe(5, 'paul'),
      recipe(4, null),
    ])
    expect(latest.map(({ id }) => id)).toEqual([7, 6, 5, 4])
    expect(total).toBe(4)
    expect(authors.map(({ id, count, latest: { id: last } }) => [id, count, last])).toEqual([
      ['paul', 2, 7],
      ['julie', 1, 6],
    ])
  })

  it('montre au plus six recettes', () => {
    expect(discover(Array.from({ length: 9 }, (_, index) => recipe(9 - index, 'a'))).latest).toHaveLength(6)
  })

  it('invite à partager sous six recettes ou sous trois auteurs', () => {
    const many = (authors: string[]) => authors.map((author, index) => recipe(99 - index, author))
    expect(discover([]).isThin).toBe(true)
    expect(discover(many(['a', 'a', 'a', 'a', 'a', 'a', 'a'])).isThin).toBe(true)
    expect(discover(many(['a', 'b', 'c', 'a', 'b'])).isThin).toBe(true)
    expect(discover(many(['a', 'b', 'c', 'a', 'b', 'c'])).isThin).toBe(false)
  })
})

describe('profil montré aux autres', () => {
  it('ne montre jamais d’adresse e-mail', () => {
    expect(publicName('Chloé')).toBe('Chloé')
    expect(publicName('@chloe')).toBe('@chloe')
    expect(publicName('julie@exemple.fr')).toBe('Un gourmand')
    expect(publicName(' ')).toBe('Un gourmand')
    expect(publicName(null)).toBe('Un gourmand')
    expect(publicBio('J’aime le pain.')).toBe('J’aime le pain.')
    expect(publicBio('Écrivez-moi : julie@exemple.fr !')).toBe('')
  })
})
