import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../../api/recipe-preview'
import vercel from '../../vercel.json'
import { buildPreviewHtml, type PreviewRecipe } from './recipePreview'

const recipe: PreviewRecipe = {
  id: 7, title: 'Tarte aux pommes', description: 'La recette de mamie.',
  image_url: 'https://exemple.fr/tarte.jpg', prep_time: 20, cook_time: 40, servings: 6,
}

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

function withDatabase(rows: PreviewRecipe[]) {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://base.test')
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'cle')
  const read = vi.fn(async (url: string) => { void url; return Response.json(rows) })
  vi.stubGlobal('fetch', read)
  return read
}

describe('aperçu d’une recette partagée', () => {
  it('montre le titre, la photo, le temps et les portions', () => {
    const html = buildPreviewHtml(recipe)
    expect(html).toContain('property="og:title" content="Tarte aux pommes"')
    expect(html).toContain('property="og:image" content="https://exemple.fr/tarte.jpg"')
    expect(html).toMatch(/og:description" content="1 h, 6 personnes · La recette de mamie\."/)
  })

  it('n’exécute rien de ce qui est écrit dans la recette', () => {
    const html = buildPreviewHtml({ ...recipe, title: '"><script>alert(1)</script>', image_url: 'javascript:alert(1)' })
    expect(html).not.toContain('<script')
    expect(html).not.toContain('javascript:')
  })

  it('ne lit que les recettes partagées, et reste muet sur les autres', async () => {
    const read = withDatabase([])
    const html = await (await GET(new Request('https://x.test/api/recipe-preview?id=7'))).text()
    expect(read.mock.calls[0][0]).toContain('id=eq.7&status=eq.published')
    expect(html).toContain('og:title" content="Carnet de recettes"')
  })

  it('refuse un identifiant bricolé, et garde un aperçu si la base ne répond pas', async () => {
    const read = withDatabase([recipe])
    await GET(new Request('https://x.test/api/recipe-preview?id=7%26select%3D*'))
    expect(read).not.toHaveBeenCalled()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    read.mockRejectedValue(new Error('coupure'))
    const answer = await GET(new Request('https://x.test/recipes/7'))
    expect(answer.status).toBe(200)
  })

  it('ne concerne que les robots des messageries, jamais un navigateur', () => {
    const pattern = new RegExp(`^${vercel.rewrites[0].has![0].value}$`)
    for (const robot of ['WhatsApp/2.23.20.0 A', 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_11_1) AppleWebKit/601.2.4 (KHTML, like Gecko) Version/9.0.1 Safari/601.2.4 facebookexternalhit/1.1 Facebot Twitterbot/1.0', 'TelegramBot (like TwitterBot)', 'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)', 'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)', 'LinkedInBot/1.0'])
      expect(pattern.test(robot), robot).toBe(true)
    for (const person of ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', 'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36 [FBAN/FB4A;FBAV/480]', 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0 WhatsApp/2.24', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'])
      expect(pattern.test(person), person).toBe(false)
  })
})
