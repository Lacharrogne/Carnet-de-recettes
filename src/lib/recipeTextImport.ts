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
  // Le mot revient souvent (« Préparation : 10 min », puis le titre « Préparation ») :
  // on garde la première fois où une durée le suit.
  const pattern = new RegExp(`${label.source}\\s*(?:time)?\\s*:?\\s*([^\\n,;|]{1,20})`, 'gi')
  for (const match of text.matchAll(pattern)) {
    const minutes = parseDuration(match[1])
    if (minutes) return Math.min(minutes, 24 * 60)
  }
  const reversed = text.match(new RegExp(`(\\d[^\\n,;|.]{0,14}?)\\s*de\\s+${label.source}`, 'i'))
  return reversed ? Math.min(parseDuration(reversed[1]), 24 * 60) : 0
}

/** Une durée seule sur sa ligne (« 15 min », « 1 h 30 », « - » quand il n'y en a pas). */
function isLoneDuration(line: string) {
  return /^(?:[-–—]|\d+\s*(?:h(?:eures?)?\s*(?:\d+\s*(?:min\w*|mn)?)?|min\w*|mn))$/i.test(line)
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

  const servingsMatch = raw.match(/(?:pour\s+)?\b(\d{1,2})\s*(?:personnes?|pers\b|parts?|portions?|couverts?)/i)
  const prepTime = findTime(raw, /pr[ée]paration/)
  const cookTime = findTime(raw, /cuisson/)

  let title = ''
  let description = ''
  const ingredients: string[] = []
  const steps: string[] = []
  let section: 'intro' | 'ingredients' | 'steps' = 'intro'
  let sawHeader = false

  for (const [index, line] of nonEmpty.slice(0, MAX_LINES).entries()) {
    // « Préparation : » suivi de « 15 min » : une durée, pas le début des étapes.
    if (isLoneDuration(line)) continue
    if (title && isMetaLine(line) && isLoneDuration(nonEmpty[index + 1] ?? '')) continue

    if (INGREDIENTS_HEADER.test(line) && line.length < 60) {
      section = 'ingredients'
      sawHeader = true
      continue
    }
    if (STEPS_HEADER.test(line) && line.length < 60 && !/\d/.test(line.replace(/^.*?:|\(.*?\)/g, ''))) {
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
      // « Pour la pâte : » annonce une partie de la recette, ce n'est pas un article.
      if (/:$/.test(item) && !/\d/.test(item)) continue
      ingredients.push(item)
    } else {
      steps.push(item.replace(/^\d+\s*[-–]\s+/, ''))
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
