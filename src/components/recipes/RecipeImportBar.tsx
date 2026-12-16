import { useState, type FormEvent } from 'react'

import { parseRecipeText } from '../../lib/recipeTextImport'
import { importRecipeFromUrl, type ImportedRecipe } from '../../services/recipeImport'
import Button from '../ui/Button'
import Input from '../ui/Input'

/**
 * Barre d'import : depuis un lien (fonction serveur qui lit la page) ou en
 * collant le texte d'une recette (analyse locale, `lib/recipeTextImport`).
 * Dans les deux cas, on préremplit le formulaire, relu avant d'enregistrer.
 */
export default function RecipeImportBar({
  onImported,
}: {
  onImported: (recipe: ImportedRecipe) => void
}) {
  const [mode, setMode] = useState<'link' | 'text'>('link')
  const [text, setText] = useState('')
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function handleTextSubmit(event: FormEvent) {
    event.preventDefault()
    const recipe = parseRecipeText(text)
    if (!recipe) {
      setError(
        'Recette non reconnue. Collez le titre, puis les ingrédients (un par ligne) et les étapes.',
      )
      return
    }
    setError('')
    onImported(recipe)
    setText('')
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()

    const trimmed = url.trim()
    if (!trimmed) return

    setLoading(true)
    setError('')

    try {
      const recipe = await importRecipeFromUrl(trimmed)
      onImported(recipe)
      setUrl('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import impossible.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="rounded-[1.75rem] bg-gradient-to-br from-terracotta-soft/70 to-honey-soft/50 p-5 ring-1 ring-bark sm:p-6">
      <div className="flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm ring-1 ring-bark">
          🪄
        </span>

        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-black text-cacao">
            Importer une recette
          </h2>

          <div
            className="mt-3 inline-flex rounded-full bg-white/70 p-1 ring-1 ring-bark"
            role="tablist"
            aria-label="Source de l’import"
          >
            {(
              [
                ['link', 'Depuis un lien'],
                ['text', 'Coller le texte'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={mode === value}
                onClick={() => {
                  setMode(value)
                  setError('')
                }}
                className={`rounded-full px-4 py-1.5 text-sm font-black transition ${
                  mode === value
                    ? 'bg-cacao text-white'
                    : 'text-cacao hover:bg-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {mode === 'text' ? (
            <form
              onSubmit={handleTextSubmit}
              className="mt-4 flex flex-col gap-2.5"
            >
              <p className="text-sm leading-6 text-hazel">
                Collez une recette copiée d’un site, d’un message ou de vos
                notes : titre, ingrédients et étapes sont rangés pour vous.
              </p>
              <textarea
                value={text}
                onChange={(event) => {
                  setText(event.target.value)
                  setError('')
                }}
                rows={8}
                placeholder={
                  'Crêpes\nPour 4 personnes\n\nIngrédients\n250 g de farine\n4 œufs\n\nPréparation\n1. Mélangez la farine et les œufs…'
                }
                aria-label="Texte de la recette à importer"
                className="w-full resize-y rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-cacao ring-1 ring-bark outline-none transition placeholder:text-hazel/70 focus:ring-2 focus:ring-terracotta/40"
              />
              <Button type="submit" disabled={!text.trim()}>
                Remplir le formulaire
              </Button>
            </form>
          ) : (
            <>
          <p className="mt-3 text-sm leading-6 text-hazel">
            Collez l’adresse d’une recette trouvée sur un site de cuisine : le
            formulaire se remplit pour vous (ingrédients, étapes, temps, photo).
          </p>

          <form
            onSubmit={handleSubmit}
            className="mt-4 flex flex-col gap-2.5 sm:flex-row"
          >
            <Input
              type="url"
              inputMode="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://exemple.com/ma-recette"
              aria-label="Lien de la recette à importer"
              wrapperClassName="min-w-0 flex-1"
              disabled={loading}
            />

            <Button type="submit" disabled={loading || !url.trim()}>
              {loading ? 'Import…' : 'Importer'}
            </Button>
          </form>
            </>
          )}

          {error && (
            <p className="mt-3 rounded-xl bg-[#f7e3de] px-3 py-2 text-sm font-bold text-[#b23b2e]">
              {error}
            </p>
          )}

          {mode === 'link' && (
            <p className="mt-3 text-xs leading-5 text-hazel">
              Fonctionne avec la plupart des grands sites de cuisine. Vous
              pouvez tout ajuster ensuite avant d’enregistrer.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
