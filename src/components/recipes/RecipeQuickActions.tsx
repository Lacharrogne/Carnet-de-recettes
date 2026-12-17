import { Link } from 'react-router-dom'
import Button from '../ui/Button'
import { formatCookedDate, type CookingEntry } from '../../lib/cookingHistory'
import AddToCollectionMenu from './AddToCollectionMenu'
import type { Recipe } from '../../types/recipe'

type RecipeQuickActionsProps = {
  isOwner: boolean
  openGuidedCooking: () => void
  recipe: Recipe
  handleMarkCooked: () => void
  cookEntry: CookingEntry | null
  handleToggleFavorite: () => Promise<void>
  favoriteLoading: boolean
  isFavorite: boolean
  handleShare: () => Promise<void>
  handleCopyLink: () => Promise<void>
  handlePrint: () => void
  handleDuplicate: () => Promise<void>
  isDuplicating: boolean
  handleDelete: () => Promise<void>
  isDeleting: boolean
  handleUndoCooked: () => void
}

/** Actions rapides de la fiche : cuisiner, planifier, imprimer, partager, modifier. */
export function RecipeQuickActions({
  isOwner,
  openGuidedCooking,
  recipe,
  handleMarkCooked,
  cookEntry,
  handleToggleFavorite,
  favoriteLoading,
  isFavorite,
  handleShare,
  handleCopyLink,
  handlePrint,
  handleDuplicate,
  isDuplicating,
  handleDelete,
  isDeleting,
  handleUndoCooked,
}: RecipeQuickActionsProps) {
  return (
    <div className="rounded-[1.75rem] bg-white p-4 shadow-sm ring-1 ring-bark print:hidden sm:rounded-[2rem] sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="text-xs font-black uppercase tracking-wide text-orange-600 sm:text-sm">
                Actions rapides
              </p>
    
              {isOwner && (
                <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">
                  Votre recette
                </span>
              )}
            </div>
    
            <div className="space-y-4">
              <Button
                type="button"
                onClick={openGuidedCooking}
                disabled={recipe.steps.length === 0}
                fullWidth
                size="lg"
              >
                <span>▶</span>
                <span>Lancer la recette</span>
              </Button>
    
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
                <button
                  type="button"
                  data-burst="🎉,👩‍🍳,✨,🍽️"
                  data-burst-count="14"
                  onClick={handleMarkCooked}
                  className="group flex flex-col items-center justify-center gap-2 rounded-2xl bg-cream-50 px-2 py-4 text-center ring-1 ring-bark transition hover:-translate-y-0.5 hover:bg-white hover:ring-terracotta/40"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sage-soft text-xl transition group-hover:scale-110">
                    ✅
                  </span>
                  <span className="text-xs font-bold leading-tight text-cacao">
                    {cookEntry ? `Cuisiné ×${cookEntry.count}` : 'J’ai cuisiné'}
                  </span>
                </button>
    
                <button
                  type="button"
                  onClick={handleToggleFavorite}
                  disabled={favoriteLoading}
                  className="group flex flex-col items-center justify-center gap-2 rounded-2xl bg-cream-50 px-2 py-4 text-center ring-1 ring-bark transition hover:-translate-y-0.5 hover:bg-white hover:ring-terracotta/40 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-full text-xl transition group-hover:scale-110 ${
                      isFavorite
                        ? 'bg-terracotta text-espresso'
                        : 'bg-terracotta-soft text-terracotta-deep'
                    }`}
                  >
                    {isFavorite ? '♥' : '♡'}
                  </span>
                  <span className="text-xs font-bold leading-tight text-cacao">
                    Favoris
                  </span>
                </button>
    
                <button
                  type="button"
                  onClick={handleShare}
                  className="group flex flex-col items-center justify-center gap-2 rounded-2xl bg-cream-50 px-2 py-4 text-center ring-1 ring-bark transition hover:-translate-y-0.5 hover:bg-white hover:ring-terracotta/40"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-honey-soft text-xl transition group-hover:scale-110">
                    📤
                  </span>
                  <span className="text-xs font-bold leading-tight text-cacao">
                    Partager
                  </span>
                </button>
    
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="group flex flex-col items-center justify-center gap-2 rounded-2xl bg-cream-50 px-2 py-4 text-center ring-1 ring-bark transition hover:-translate-y-0.5 hover:bg-white hover:ring-terracotta/40"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-honey-soft text-xl transition group-hover:scale-110">
                    🔗
                  </span>
                  <span className="text-xs font-bold leading-tight text-cacao">
                    Copier
                  </span>
                </button>
    
                <button
                  type="button"
                  onClick={handlePrint}
                  className="group flex flex-col items-center justify-center gap-2 rounded-2xl bg-cream-50 px-2 py-4 text-center ring-1 ring-bark transition hover:-translate-y-0.5 hover:bg-white hover:ring-terracotta/40"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sage-soft text-xl transition group-hover:scale-110">
                    🖨️
                  </span>
                  <span className="text-xs font-bold leading-tight text-cacao">
                    Imprimer
                  </span>
                </button>
    
                <button
                  type="button"
                  onClick={handleDuplicate}
                  disabled={isDuplicating}
                  className="group flex flex-col items-center justify-center gap-2 rounded-2xl bg-cream-50 px-2 py-4 text-center ring-1 ring-bark transition hover:-translate-y-0.5 hover:bg-white hover:ring-terracotta/40 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-terracotta-soft text-xl transition group-hover:scale-110">
                    📄
                  </span>
                  <span className="text-xs font-bold leading-tight text-cacao">
                    {isDuplicating ? '…' : 'Dupliquer'}
                  </span>
                </button>
    
                <AddToCollectionMenu recipeId={recipe.id} />
    
                {isOwner && (
                  <>
                    <Link
                      to={`/recipes/${recipe.id}/edit`}
                      className="group flex flex-col items-center justify-center gap-2 rounded-2xl bg-cream-50 px-2 py-4 text-center ring-1 ring-bark transition hover:-translate-y-0.5 hover:bg-white hover:ring-terracotta/40"
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-honey-soft text-xl transition group-hover:scale-110">
                        ✏️
                      </span>
                      <span className="text-xs font-bold leading-tight text-cacao">
                        Modifier
                      </span>
                    </Link>
    
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={isDeleting}
                      className="group flex flex-col items-center justify-center gap-2 rounded-2xl bg-cream-50 px-2 py-4 text-center ring-1 ring-bark transition hover:-translate-y-0.5 hover:bg-white hover:ring-danger disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-danger-soft text-xl transition group-hover:scale-110">
                        🗑️
                      </span>
                      <span className="text-xs font-bold leading-tight text-danger-deep">
                        {isDeleting ? '…' : 'Supprimer'}
                      </span>
                    </button>
                  </>
                )}
              </div>
    
              {cookEntry && (
                <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-sage-deep">
                  <span>
                    🍳 Déjà cuisiné {cookEntry.count} fois · dernière fois le{' '}
                    {formatCookedDate(cookEntry.lastCookedAt)}
                  </span>
                  <button
                    type="button"
                    onClick={handleUndoCooked}
                    className="text-xs font-bold text-hazel underline underline-offset-2 transition hover:text-cacao"
                  >
                    annuler
                  </button>
                </p>
              )}
            </div>
          </div>
  )
}
