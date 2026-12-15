import { describe, expect, it } from 'vitest'
import { buildGroceriesExpenseUrl, parseEuroAmount } from './budgetLink'

describe('parseEuroAmount', () => {
  it('comprend les saisies françaises', () => {
    expect(parseEuroAmount('54,20')).toBe(54.2)
    expect(parseEuroAmount(' 54,2 € ')).toBe(54.2)
    expect(parseEuroAmount('1 254,90')).toBe(1254.9)
    expect(parseEuroAmount('12')).toBe(12)
  })

  it('refuse le vide, le négatif et les fautes de frappe', () => {
    expect(parseEuroAmount('')).toBeNull()
    expect(parseEuroAmount('-5')).toBeNull()
    expect(parseEuroAmount('0')).toBeNull()
    expect(parseEuroAmount('12,345')).toBeNull()
    expect(parseEuroAmount('douze')).toBeNull()
  })
})

describe('buildGroceriesExpenseUrl', () => {
  it('ouvre le formulaire de dépense pré-rempli du budget', () => {
    const url = new URL(
      buildGroceriesExpenseUrl({
        amount: 54.2,
        itemCount: 12,
        date: new Date(2026, 11, 14),
      }),
    )
    expect(url.origin).toBe('https://budget.lescarnets.app')
    expect(url.pathname).toBe('/transactions')
    expect(url.searchParams.get('action')).toBe('new')
    expect(url.searchParams.get('titre')).toBe('Courses')
    expect(url.searchParams.get('categorie')).toBe('groceries')
    expect(url.searchParams.get('montant')).toBe('54.20')
    expect(url.searchParams.get('note')).toBe('12 articles de la liste du 14 décembre')
  })

  it('laisse le montant à saisir dans le budget s’il est inconnu', () => {
    const url = new URL(buildGroceriesExpenseUrl({ amount: null, itemCount: 1 }))
    expect(url.searchParams.has('montant')).toBe(false)
    expect(url.searchParams.get('note')).toMatch(/^1 article de la liste du /)
  })
})
