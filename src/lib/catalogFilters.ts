import { RECIPE_CATEGORIES, RECIPE_DIFFICULTIES } from '../data/recipeOptions'
import type { Difficulty, Recipe, RecipeCategory } from '../types/recipe'
import { checkRecipe, DIET_OPTIONS, type DietCheck, type DietKey } from './dietFilters'
import { sortByProtein } from './proteinSort'
import {
  byDifficulty,
  byName,
  byTime,
  isWithinTime,
  matchesCategory,
  searchRecipes,
} from './recipeFilter'

/**
 * Filtres de la page Recettes. Ils vivent dans l'adresse : en revenant d'une
 * fiche, on retrouve sa liste, et une recherche peut se partager.
 */
export type CatalogSort = 'popular' | 'recent' | 'name' | 'time' | 'difficulty' | 'protein'

export type CatalogFilters = {
  search: string
  category: RecipeCategory | null
  /** `null` : pas de tri demandé (ordre alphabétique). */
  sort: CatalogSort | null
  difficulty: Difficulty | null
  /** Préparation + cuisson, en minutes. 0 : sans limite. */
  maxTime: number
  tags: string[]
  diets: DietKey[]
  /** « Voir toutes les recettes » : la liste entière, sans filtre. */
  all: boolean
}

export const MAX_TIME_OPTIONS = [15, 30, 45, 60, 90]

const SORT_PARAMS: Record<CatalogSort, string> = {
  popular: 'populaires',
  recent: 'recentes',
  name: 'nom',
  time: 'temps',
  difficulty: 'difficulte',
  // Adresse déjà utilisée par le Carnet de sport : ne pas la changer.
  protein: 'proteines',
}

const readList = (value: string | null) => (value ? value.split(',').filter(Boolean) : [])

export function readCatalogFilters(params: URLSearchParams): CatalogFilters {
  const maxTime = Number(params.get('temps'))
  return {
    search: params.get('q') ?? '',
    category: RECIPE_CATEGORIES.find(({ value }) => value === params.get('category'))?.value ?? null,
    sort: (Object.keys(SORT_PARAMS) as CatalogSort[]).find((key) => SORT_PARAMS[key] === params.get('tri')) ?? null,
    difficulty: RECIPE_DIFFICULTIES.find((level) => level === params.get('niveau')) ?? null,
    maxTime: MAX_TIME_OPTIONS.includes(maxTime) ? maxTime : 0,
    tags: readList(params.get('tags')),
    diets: DIET_OPTIONS.map(({ key }) => key).filter((key) => readList(params.get('regimes')).includes(key)),
    all: params.get('vue') === 'toutes',
  }
}

export function writeCatalogFilters(filters: CatalogFilters): Record<string, string> {
  const params: Record<string, string> = {}
  if (filters.search.trim()) params.q = filters.search
  if (filters.category) params.category = filters.category
  if (filters.sort) params.tri = SORT_PARAMS[filters.sort]
  if (filters.difficulty) params.niveau = filters.difficulty
  if (filters.maxTime) params.temps = String(filters.maxTime)
  if (filters.tags.length > 0) params.tags = filters.tags.join(',')
  if (filters.diets.length > 0) params.regimes = filters.diets.join(',')
  if (filters.all) params.vue = 'toutes'
  return params
}

/** Dès qu'un choix est fait, tri compris, la page montre des recettes. */
export const showsResults = (filters: CatalogFilters) =>
  Object.keys(writeCatalogFilters(filters)).length > 0

/** Notes données par d'autres que l'auteur (`ratingsFromOthers`). */
type Ratings = Map<number, { average: number; count: number }>

/** Tout ce que demandent les filtres, sauf les régimes. */
function filterAndSort(recipes: Recipe[], filters: CatalogFilters, ratings: Ratings): Recipe[] {
  const { category, difficulty, maxTime, tags, sort } = filters

  const result = searchRecipes(recipes, filters.search).filter((recipe) => {
    if (category && !matchesCategory(recipe, category)) return false
    if (difficulty && recipe.difficulty !== difficulty) return false
    if (maxTime && !isWithinTime(recipe, maxTime)) return false
    return tags.every((tag) => recipe.tags.includes(tag))
  })

  if (sort === 'protein') return sortByProtein(result)
  if (sort === 'recent') return result.sort((a, b) => b.id - a.id)
  if (sort === 'time') return result.sort(byTime)
  if (sort === 'difficulty') return result.sort(byDifficulty)
  if (sort === 'popular') {
    const note = (recipe: Recipe) => ratings.get(recipe.id) ?? { average: 0, count: 0 }
    return result.sort(
      (a, b) => note(b).average - note(a).average || note(b).count - note(a).count || b.id - a.id,
    )
  }
  return result.sort(byName)
}

export type RecipeToCheck = { recipe: Recipe; toCheck: DietCheck['toCheck'] }

/**
 * `sure` : recettes qui conviennent. `toCheck` : celles dont un ingrédient est à
 * vérifier pour les régimes choisis, jamais mêlées aux premières.
 */
export function filterCatalog(
  recipes: Recipe[],
  filters: CatalogFilters,
  ratings: Ratings,
): { sure: Recipe[]; toCheck: RecipeToCheck[] } {
  const sure: Recipe[] = []
  const toCheck: RecipeToCheck[] = []
  for (const recipe of filterAndSort(recipes, filters, ratings)) {
    const check = checkRecipe(recipe, filters.diets)
    if (check.status === 'ok') sure.push(recipe)
    if (check.status === 'check') toCheck.push({ recipe, toCheck: check.toCheck })
  }
  return { sure, toCheck }
}
