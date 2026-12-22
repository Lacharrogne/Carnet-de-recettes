import { expect, it } from 'vitest'
import { formatMinutes, sliderValueOf } from './kitchenDuration'

it('écrit une durée de recette', () => {
  expect(formatMinutes(0)).toBe('0 min')
  expect(formatMinutes(45)).toBe('45 min')
  expect(formatMinutes(90)).toBe('1 h 30')
  expect(formatMinutes(120)).toBe('2 h')
})

it('lit un champ du formulaire', () => {
  expect(sliderValueOf('')).toBeNull()
  expect(sliderValueOf('abc')).toBeNull()
  expect(sliderValueOf('12,5')).toBe(12.5)
  expect(sliderValueOf('0')).toBe(0)
})
