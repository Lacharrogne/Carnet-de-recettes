import { describe, expect, it } from 'vitest'

import {
  DAYS,
  MEALS,
  PLANNER_STORAGE_KEY,
  MAIN_MEALS_PER_WEEK,
  countPlanned,
  createEmptyPlanner,
  getDayLabel,
  getMealLabel,
  getSavedPlanner,
} from './weeklyPlanner'

describe('weeklyPlanner', () => {
  it('expose la clé de stockage partagée', () => {
    expect(PLANNER_STORAGE_KEY).toBe('carnet-recettes-weekly-planner')
  })

  it('définit 7 jours et 5 repas par jour', () => {
    expect(DAYS).toHaveLength(7)
    expect(MEALS).toHaveLength(5)
  })

  it('crée un planning vide complet (5 repas par jour)', () => {
    const planner = createEmptyPlanner()

    const emptyDay = {
      breakfast: '',
      lunch: '',
      snack: '',
      dinner: '',
      dessert: '',
    }
    expect(planner.monday).toEqual(emptyDay)
    expect(planner.sunday).toEqual(emptyDay)
  })

  it('traduit les clés de jour et de repas', () => {
    expect(getDayLabel('monday')).toBe('Lundi')
    expect(getMealLabel('lunch')).toBe('Déjeuner')
    expect(getMealLabel('dinner')).toBe('Dîner')
  })

  it('retombe sur la clé brute pour une valeur inconnue', () => {
    // @ts-expect-error volontaire : clé hors union pour tester le repli
    expect(getDayLabel('funday')).toBe('funday')
  })

  it('renvoie un planning vide hors environnement navigateur', () => {
    expect(getSavedPlanner()).toEqual(createEmptyPlanner())
  })
})

describe('countPlanned', () => {
  it('un petit déjeuner, un goûter ou un dessert ne compte pas dans les 14 déjeuners et dîners', () => {
    const planner = createEmptyPlanner()
    planner.monday = { breakfast: '1', lunch: '2', snack: '3', dinner: '', dessert: '4' }
    planner.friday.dessert = '5'
    expect(MAIN_MEALS_PER_WEEK).toBe(14)
    expect(countPlanned(planner)).toEqual({ mainMeals: 1, recipes: 5, days: 2 })
  })

  it('une semaine pleine ne dépasse pas 14, même avec tous les desserts', () => {
    const planner = createEmptyPlanner()
    for (const { key } of DAYS) planner[key] = { breakfast: '1', lunch: '1', snack: '1', dinner: '1', dessert: '1' }
    expect(countPlanned(planner)).toEqual({ mainMeals: 14, recipes: 35, days: 7 })
  })

  it('une recette supprimée ne compte plus', () => {
    const planner = createEmptyPlanner()
    planner.monday.lunch = '1'
    planner.tuesday.dinner = '2'
    expect(countPlanned(planner, (id) => id === '1')).toEqual({ mainMeals: 1, recipes: 1, days: 1 })
  })
})
