import { buildPreviewHtml, PREVIEW_COLUMNS, type PreviewRecipe } from '../src/lib/recipePreview.js'

/**
 * Page servie aux robots d'aperçu (WhatsApp, iMessage, Messenger…) pour
 * `/recipes/:id`, voir `vercel.json`. Lecture sans compte : la base elle-même
 * refuse les recettes privées, et le filtre `status` le répète.
 */
async function readSharedRecipe(id: string): Promise<PreviewRecipe | null> {
  const { env } = process
  const url = env.VITE_SUPABASE_URL
  const key = env.VITE_SUPABASE_KEY || env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return null

  const response = await fetch(
    `${url}/rest/v1/recipes?select=${PREVIEW_COLUMNS}&id=eq.${id}&status=eq.published&limit=1`,
    { headers: { apikey: key }, signal: AbortSignal.timeout(4000) },
  )
  if (!response.ok) throw new Error(`Lecture impossible : ${response.status}`)

  return ((await response.json()) as PreviewRecipe[])[0] ?? null
}

export async function GET(request: Request) {
  const url = new URL(request.url, 'https://recettes.lescarnets.app')
  const id = url.searchParams.get('id') ?? url.pathname.match(/^\/recipes\/(\d+)/)?.[1] ?? ''
  let recipe: PreviewRecipe | null = null

  try {
    if (/^\d{1,15}$/.test(id)) recipe = await readSharedRecipe(id)
  } catch (error) {
    // Un aperçu simple vaut mieux qu'un lien sans aperçu.
    console.error(error)
  }

  return new Response(buildPreviewHtml(recipe), {
    // Jamais gardée : une recette peut redevenir privée.
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}
