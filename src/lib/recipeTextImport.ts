import type { ImportedRecipe } from '../services/recipeImport'

/**
 * Import par copier-coller : transforme le texte brut d'une recette (copié
 * d'un site, d'un message, d'une note) en champs du formulaire.
 *
 * Analyse locale, gratuite, sans serveur. Prudente : ce qui n'est pas reconnu
 * avec certitude est laissé à la personne, qui relit le formulaire avant
 * d'enregistrer.
 */

const INGREDIENTS_HEADER = /^(?:les\s+)?ingr[ée]dients?\b/i
const STEPS_HEADER =
  /^(?:la\s+)?(?:pr[ée]paration|[ée]tapes?|instructions?|d[ée]roul[ée]|m[ée]thode|r[ée]alisation|recette)\s*(?:\(|:|$)/i
const BULLET = /^\s*(?:[-–—•*·▪▢□☐✓✔]|\d+\s*[.)]\s|[ée]tape\s*\d+\s*[:.)-]?)\s*/i
const QUANTITY_START = /^(?:\d+(?:[.,/]\d+)?|une?|deux|trois|quatre|cinq|six|quelques|1\/2|½|¼|¾)\s/i
const MAX_LINES = 400

function cleanLine(line: string) {
  return line.replace(/\s+/g, ' ').replace(/^#+\s*/, '').trim()
}

function stripBullet(line: string) {
  return line.replace(BULLET, '').trim()
}

/** « 1 h 30 », « 1h30 », « 45 min », « 20 minutes » → minutes. */
export function parseDuration(text: string): number {
  const hours = text.match(/(\d+)\s*h(?:eures?)?\s*(\d+)?/i)
  if (hours) return Number(hours[1]) * 60 + (hours[2] ? Number(hours[2]) : 0)
  const minutes = text.match(/(\d+)\s*(?:min|mn)/i)
  return minutes ? Number(minutes[1]) : 0
}

function findTime(text: string, label: RegExp): number {
  const match = text.match(new RegExp(`${label.source}\\s*(?:time)?\\s*:?\\s*([^\\n,;|]{1,20})`, 'i'))
  return match ? Math.min(parseDuration(match[1]), 24 * 60) : 0
}

function isMetaLine(line: string) {
  return /^(?:pr[ée]paration|cuisson|repos|temps|total|portions?|pour\s+\d|\d+\s*(?:personnes?|parts?|portions?)|difficult[ée]|co[ûu]t|budget)\b/i.test(line)
}

export function parseRecipeText(raw: string): ImportedRecipe | null {
  const lines = raw
    .split(/\r?\n/)
    .slice(0, MAX_LINES)
    .map(cleanLine)

  const nonEmpty = lines.filter(Boolean)
  if (nonEmpty.length < 2) return null

  const servingsMatch = raw.match(/(?:pour\s+)?(\d{1,2})\s*(?:personnes?|pers\b|parts?|portions?|couverts?)/i)
  const prepTime = findTime(raw, /pr[ée]paration/)
  const cookTime = findTime(raw, /cuisson/)

  let title = ''
  let description = ''
  const ingredients: string[] = []
  const steps: string[] = []
  let section: 'intro' | 'ingredients' | 'steps' = 'intro'
  let sawHeader = false

  for (const line of lines) {
    if (!line) continue

    if (INGREDIENTS_HEADER.test(line) && line.length < 60) {
      section = 'ingredients'
      sawHeader = true
      continue
    }
    if (STEPS_HEADER.test(line) && line.length < 60 && !/\d/.test(line.replace(/^.*?:/, ''))) {
      section = 'steps'
      sawHeader = true
      continue
    }

    if (section === 'intro') {
      if (!title) {
        title = stripBullet(line).replace(/[:.]$/, '')
        continue
      }
      if (isMetaLine(line)) continue
      if (!sawHeader && (QUANTITY_START.test(stripBullet(line)) || /^\s*[-–•*]/.test(line))) {
        // Pas de titre de section : une ligne qui commence par une quantité
        // ou une puce est très probablement un ingrédient.
        ingredients.push(stripBullet(line))
        continue
      }
      if (!sawHeader && (/^\s*\d+\s*[.)]/.test(line) || line.length > 80)) {
        steps.push(stripBullet(line))
        continue
      }
      if (!description && line.length <= 300) description = line
      continue
    }

    const item = stripBullet(line)
    if (!item) continue
    if (section === 'ingredients') {
      if (isMetaLine(item) && !QUANTITY_START.test(item)) continue
      ingredients.push(item)
    } else {
      steps.push(item)
    }
  }

  if (ingredients.length === 0 && steps.length === 0) return null

  return {
    title: title.slice(0, 120),
    description: description.slice(0, 300),
    ingredients: ingredients.map((item) => item.slice(0, 200)).slice(0, 80),
    steps: steps.map((item) => item.slice(0, 1500)).slice(0, 60),
    prepTime,
    cookTime,
    servings: servingsMatch ? Math.min(Number(servingsMatch[1]), 50) : 0,
    imageUrl: null,
    sourceUrl: '',
  }
}
