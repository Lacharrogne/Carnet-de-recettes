import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { askAccount } from '../../lib/accountReasons'

import { useAuth } from '../../context/useAuth'
import { useEntitlement } from '../../lib/useEntitlement'
import {
  addRecipeToCollection,
  createCollection,
  getCollectionIdsForRecipe,
  getCollections,
  removeRecipeFromCollection,
  type RecipeCollection,
} from '../../services/collections'

/**
 * Bouton + panneau repliable pour ranger une recette dans une (ou plusieurs)
 * collections, avec création à la volée. Réservé aux personnes connectées et
 * avec un accès valide (comme les autres actions perso).
 */
const PANEL_WIDTH = 288
const SCREEN_MARGIN = 16

/** Largeur et décalage du menu pour qu'il reste entier à l'écran, quelle que soit la place du bouton. */
function placePanel(button: DOMRect) {
  const width = Math.min(PANEL_WIDTH, window.innerWidth - 2 * SCREEN_MARGIN)
  const left = Math.min(
    Math.max(button.right - width, SCREEN_MARGIN),
    window.innerWidth - SCREEN_MARGIN - width,
  )
  return { width, left: left - button.left }
}

export default function AddToCollectionMenu({ recipeId }: { recipeId: number }) {
  const { user } = useAuth()
  const { hasAccess } = useEntitlement()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()

  const [open, setOpen] = useState(false)
  const [place, setPlace] = useState({ width: PANEL_WIDTH, left: 0 })
  const menuRef = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(false)
  const [collections, setCollections] = useState<RecipeCollection[]>([])
  const [memberIds, setMemberIds] = useState<Set<string>>(new Set())
  const [newName, setNewName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Toucher ailleurs ou Échap referme le menu.
  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  async function handleTogglePanel(event: MouseEvent<HTMLButtonElement>) {
    if (open) {
      setOpen(false)
      return
    }

    if (!user) {
      navigate(askAccount('/collections', pathname + search))
      return
    }

    if (!hasAccess) {
      navigate('/premium')
      return
    }

    setPlace(placePanel(event.currentTarget.getBoundingClientRect()))
    setOpen(true)
    setLoading(true)
    setError('')

    try {
      const [list, ids] = await Promise.all([
        getCollections(),
        getCollectionIdsForRecipe(recipeId),
      ])
      setCollections(list)
      setMemberIds(new Set(ids))
    } catch (err) {
      console.error(err)
      setError('Impossible de charger vos collections.')
    } finally {
      setLoading(false)
    }
  }

  async function toggleMembership(collection: RecipeCollection) {
    const isMember = memberIds.has(collection.id)

    // Mise à jour optimiste.
    setMemberIds((current) => {
      const next = new Set(current)
      if (isMember) next.delete(collection.id)
      else next.add(collection.id)
      return next
    })

    try {
      if (isMember) {
        await removeRecipeFromCollection(collection.id, recipeId)
      } else {
        await addRecipeToCollection(collection.id, recipeId)
      }
    } catch (err) {
      console.error(err)
      setError('Modification impossible, réessayez.')
      // On annule la mise à jour optimiste.
      setMemberIds((current) => {
        const next = new Set(current)
        if (isMember) next.add(collection.id)
        else next.delete(collection.id)
        return next
      })
    }
  }

  async function handleCreateAndAdd(event: FormEvent) {
    event.preventDefault()

    const name = newName.trim()
    if (!name) return

    try {
      setBusy(true)
      setError('')

      const collection = await createCollection(name)
      await addRecipeToCollection(collection.id, recipeId)

      setCollections((current) => [...current, collection])
      setMemberIds((current) => new Set(current).add(collection.id))
      setNewName('')
    } catch (err) {
      console.error(err)
      setError('Impossible de créer la collection.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={handleTogglePanel}
        aria-expanded={open}
        className="group flex w-full flex-col items-center justify-center gap-2 rounded-2xl bg-cream-50 px-2 py-4 text-center ring-1 ring-bark transition hover:-translate-y-0.5 hover:bg-white hover:ring-terracotta/40"
      >
        <span
          className={`flex h-11 w-11 items-center justify-center rounded-full text-xl transition group-hover:scale-110 ${
            open ? 'bg-sage text-white' : 'bg-sage-soft'
          }`}
        >
          🗂️
        </span>
        <span className="text-xs font-bold leading-tight text-cacao">
          Collection
        </span>
      </button>

      {open && (
        <div style={place} className="absolute z-30 mt-2 rounded-2xl bg-card p-4 text-left shadow-lg">
          {error && (
            <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-bold text-red-700">
              {error}
            </p>
          )}

          {loading ? (
            <p className="text-sm font-semibold text-stone-500">Chargement…</p>
          ) : (
            <>
              {collections.length > 0 ? (
                <ul className="space-y-1.5">
                  {collections.map((collection) => {
                    const isMember = memberIds.has(collection.id)

                    return (
                      <li key={collection.id}>
                        <button
                          type="button"
                          onClick={() => toggleMembership(collection)}
                          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold transition ${
                            isMember
                              ? 'bg-orange-100 text-orange-800'
                              : 'bg-white text-stone-700 ring-1 ring-bark hover:bg-orange-50'
                          }`}
                        >
                          <span className="text-lg">{collection.emoji}</span>
                          <span className="flex-1 truncate">
                            {collection.name}
                          </span>
                          <span aria-hidden="true">{isMember ? '✓' : '+'}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="text-sm font-semibold text-stone-500">
                  Vous n’avez pas encore de collection.
                </p>
              )}

              <form onSubmit={handleCreateAndAdd} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                  placeholder="Nouvelle collection…"
                  aria-label="Nom de la nouvelle collection"
                  className="pop-field min-w-0 flex-1"
                />
                <button
                  type="submit"
                  disabled={busy || !newName.trim()}
                  className="pop-btn pop-btn-primary pop-btn-sm shrink-0"
                >
                  {busy ? '…' : 'Créer'}
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  )
}
