import { formatMinutes } from './kitchenDuration.js'

/**
 * Aperçu d'un lien de recette dans une messagerie. Ces robots ne lancent pas
 * le JavaScript de l'appli : ils ont besoin d'une page déjà remplie.
 */
export type PreviewRecipe = {
  id: number
  title: string
  description: string | null
  image_url: string | null
  prep_time: number | null
  cook_time: number | null
  servings: number | null
}

export const PREVIEW_COLUMNS = 'id,title,description,image_url,prep_time,cook_time,servings'
const SITE = 'https://recettes.lescarnets.app'
const NAME = 'Carnet de recettes'

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

function describe(recipe: PreviewRecipe) {
  const minutes = (recipe.prep_time ?? 0) + (recipe.cook_time ?? 0)
  const servings = recipe.servings ?? 0
  const facts = [
    minutes > 0 ? formatMinutes(minutes) : '',
    servings > 0 ? `${servings} personne${servings > 1 ? 's' : ''}` : '',
  ].filter(Boolean).join(', ')
  const text = (recipe.description ?? '').replace(/\s+/g, ' ').trim()
  const full = [facts, text].filter(Boolean).join(' · ')

  return full.length > 200 ? `${full.slice(0, 199).trimEnd()}…` : full
}

/** `null` : recette privée, supprimée ou illisible. La page n'en dit rien. */
export function buildPreviewHtml(recipe: PreviewRecipe | null) {
  const photo = recipe?.image_url?.startsWith('https://') ? recipe.image_url : ''
  const url = recipe ? `${SITE}/recipes/${recipe.id}` : `${SITE}/`
  const title = recipe?.title.trim() || NAME
  const description =
    (recipe && describe(recipe)) || 'Vos recettes, le planning des repas et la liste de courses au même endroit.'
  const meta = (attribute: string, key: string, content: string) =>
    `<meta ${attribute}="${key}" content="${escapeHtml(content)}" />`

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(title)}</title>
${[
    meta('name', 'description', description),
    meta('property', 'og:type', recipe ? 'article' : 'website'),
    meta('property', 'og:site_name', NAME),
    meta('property', 'og:locale', 'fr_FR'),
    meta('property', 'og:url', url),
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    meta('property', 'og:image', photo || `${SITE}/logo.png`),
    meta('property', 'og:image:alt', photo ? title : NAME),
    meta('name', 'twitter:card', photo ? 'summary_large_image' : 'summary'),
  ].join('\n')}
</head>
<body><a href="${url}">${escapeHtml(title)}</a></body>
</html>
`
}
