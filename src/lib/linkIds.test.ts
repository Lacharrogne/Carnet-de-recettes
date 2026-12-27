import { describe, expect, it } from 'vitest'

import { isRowId, isUuid } from './linkIds'

describe('identifiants lus dans une adresse', () => {
  it('reconnaît une personne ou une collection', () => {
    expect(isUuid('7bcf11b0-8d47-442f-97de-cd52274ac045')).toBe(true)
    expect(isUuid('7BCF11B0-8D47-442F-97DE-CD52274AC045')).toBe(true)
  })

  it('refuse un lien coupé ou autre chose', () => {
    for (const value of ['', 'abc', '7bcf11b0-8d47-442f-97de-cd52274ac04', '20']) {
      expect(isUuid(value)).toBe(false)
    }
  })

  it('ne garde que les numéros de recette possibles', () => {
    expect(isRowId(20)).toBe(true)
    for (const value of [Number('abc'), 0, -3, 1.5, 1e21]) expect(isRowId(value)).toBe(false)
  })
})
