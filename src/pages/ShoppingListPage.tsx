import { useEffect, useMemo, useState, type FormEvent } from 'react'

import Alert from '../components/ui/Alert'
import Button from '../components/ui/Button'
import BudgetHandoffCard from '../components/shopping/BudgetHandoffCard'
import UsualItems from '../components/shopping/UsualItems'
import ShareListCard from '../components/shopping/ShareListCard'
import { useDialogs } from '../context/dialogContext'
import { useToast } from '../context/useToast'
import Mipop from '../components/Mipop'
import EmptyState from '../components/ui/EmptyState'
import { Skeleton } from '../components/ui/Skeleton'
import { LOGO_SRC } from '../data/brand'
import {
  buildShoppingLines,
  getCurrentDateLabel,
  groupLinesByCategory,
  type ShoppingLine,
  type ShoppingSection,
  splitShoppingInput,
} from '../lib/shoppingAggregation'
import { learnHabits, loadHabits, saveHabits, suggestHabits, type ShoppingHabit } from '../lib/shoppingHabits'
import { useAuth } from '../context/useAuth'
import { saveAdvice } from '../lib/saveAdvice'
import { getListPeople, joinNames } from '../lib/listSharing'
import { useListSharing } from '../lib/useListSharing'
import { followSharedList, newShoppingItem, refreshShopping, restoreShoppingItem, shoppingList } from '../lib/shoppingSync'
import type { ShoppingListItem } from '../services/shoppingList'

/** Le temps de lire le message et de changer d'avis. */
const UNDO_MS = 8_000

export default function ShoppingListPage() {
  const { showToast } = useToast()
  const { confirm } = useDialogs()
  const { user } = useAuth()
  const userId = user?.id ?? null
  const { shares } = useListSharing()
  const others = userId ? joinNames(getListPeople(userId, shares).names) : ''
  /** Ajouté aux confirmations : ces gestes effacent aussi chez les autres. */
  const sharedWarning = others ? ` Elle est partagée avec ${others} : les articles disparaîtront aussi pour les autres.` : ''

  useEffect(() => followSharedList(), [])

  const [items, setItems] = useState<ShoppingListItem[]>(() => shoppingList.get())
  const [newItemText, setNewItemText] = useState('')
  const [isLoaded, setIsLoaded] = useState(false)

  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [showCheckedItems, setShowCheckedItems] = useState(true)

  useEffect(() => {
    if (!userId) return
    let ignore = false

    const stop = shoppingList.subscribe(() => setItems(shoppingList.get()))
    void refreshShopping().then((hasAnswered) => {
      if (ignore) return
      setIsLoaded(true)
      if (!hasAnswered && !shoppingList.hasCopy()) {
        setErrorMessage('Impossible de charger la liste de courses. Vérifiez votre connexion.')
      }
    })

    return () => {
      ignore = true
      stop()
    }
  }, [userId])

  const visibleItems = useMemo(() => (userId ? items : []), [userId, items])

  const activeItems = useMemo(() => {
    return visibleItems.filter((item) => !item.checked)
  }, [visibleItems])

  const checkedItems = useMemo(() => {
    return visibleItems.filter((item) => item.checked)
  }, [visibleItems])

  const activeLines = useMemo(() => {
    return buildShoppingLines(activeItems)
  }, [activeItems])

  const checkedLines = useMemo(() => {
    return buildShoppingLines(checkedItems)
  }, [checkedItems])

  const activeSections = useMemo(() => {
    return groupLinesByCategory(activeLines)
  }, [activeLines])

  const checkedSections = useMemo(() => {
    return groupLinesByCategory(checkedLines)
  }, [checkedLines])

  const activeCategoryCount = useMemo(() => {
    return activeSections.length
  }, [activeSections])

  // Articles tapés à la main les fois d'avant. Au premier passage, on part de
  // ceux qui sont déjà dans la liste.
  const storedHabits = useMemo(() => (userId ? loadHabits(userId) : null), [userId])
  const [changedHabits, setChangedHabits] = useState<{ owner: string; list: ShoppingHabit[] } | null>(null)
  const savedHabits = changedHabits && changedHabits.owner === userId ? changedHabits.list : storedHabits
  const today = new Date().toLocaleDateString('sv')
  const habits =
    savedHabits ??
    learnHabits([], visibleItems.filter((item) => item.recipeId === null && item.userId === userId).map((item) => item.text), today)
  const usualItems = suggestHabits(habits, activeItems)

  function changeHabits(next: ShoppingHabit[]) {
    if (!userId) return
    setChangedHabits({ owner: userId, list: next })
    saveHabits(userId, next)
  }

  const loading = !isLoaded && visibleItems.length === 0

  /** L'écran change tout de suite ; l'envoi suit, au besoin au retour du réseau. */
  function changeItems(edit: (current: ShoppingListItem[]) => ShoppingListItem[]) {
    setErrorMessage('')
    setSuccessMessage('')
    // Avant de vider la liste, on retient ce qu'elle contenait.
    if (!savedHabits) changeHabits(habits)
    const current = shoppingList.get()
    const saving = shoppingList.save(current, edit(current))
    setItems(shoppingList.get())
    saving.catch((error) => {
      console.error(error)
      setItems(shoppingList.get())
      setSuccessMessage('')
      setErrorMessage(`La liste n’a pas pu être enregistrée. ${saveAdvice(error)}`)
    })
  }

  function setChecked(changedItems: ShoppingListItem[], checked: boolean) {
    const ids = new Set(changedItems.map((item) => item.id))
    changeItems((current) =>
      current.map((item) => (ids.has(item.id) ? { ...item, checked } : item)),
    )
  }

  function addTexts(texts: string[], owner: string) {
    changeItems((current) => [
      ...texts.map((text) => newShoppingItem(text, owner)).reverse(),
      ...current,
    ])
    changeHabits(learnHabits(habits, texts, today))
  }

  function handleAddItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const texts = splitShoppingInput(newItemText)
    if (texts.length === 0 || !userId) {
      setErrorMessage('Écrivez un ingrédient avant de l’ajouter.')
      return
    }

    addTexts(texts, userId)
    setNewItemText('')
    setSuccessMessage(
      texts.length > 1
        ? `${texts.length} ingrédients ajoutés à votre liste de courses.`
        : 'Ingrédient ajouté à votre liste de courses.',
    )
  }

  function handleToggleLine(line: ShoppingLine) {
    setChecked(line.items, !line.checked)
  }

  function handleToggleSection(section: ShoppingSection, checked: boolean) {
    setChecked(section.lines.flatMap((line) => line.items), checked)
  }

  function handleDeleteLine(line: ShoppingLine) {
    const deletedIds = new Set(line.items.map((item) => item.id))
    const removed = shoppingList.get().filter((item) => deletedIds.has(item.id))
    changeItems((current) => current.filter((item) => !deletedIds.has(item.id)))

    showToast({
      message: 'Article retiré',
      tone: 'info',
      duration: UNDO_MS,
      action: {
        label: 'Annuler',
        onClick: () => changeItems((current) => [...removed.map(restoreShoppingItem), ...current]),
      },
    })
  }

  async function handleDeleteCheckedItems() {
    if (checkedItems.length === 0) {
      return
    }

    const confirmDelete = await confirm({
      title: 'Supprimer les articles cochés',
      message: `Supprimer tous les ingrédients cochés de la liste ?${sharedWarning}`,
      confirmLabel: 'Supprimer',
      tone: 'danger',
    })

    if (!confirmDelete) {
      return
    }

    changeItems((current) => current.filter((item) => !item.checked))
    setSuccessMessage('Les ingrédients cochés ont été supprimés.')
  }

  async function handleDeleteAllItems() {
    if (visibleItems.length === 0) {
      return
    }

    const confirmDelete = await confirm({
      title: 'Vider la liste',
      message: `Voulez-vous vraiment vider toute la liste de courses ?${sharedWarning}`,
      confirmLabel: 'Tout vider',
      tone: 'danger',
    })

    if (!confirmDelete) {
      return
    }

    changeItems(() => [])
    setSuccessMessage('La liste de courses a été vidée.')
  }

  function handlePrint() {
    window.print()
  }

  if (!user) {
    return (
      <section className="bg-white px-6 py-10 text-center rounded-3xl shadow-sm">
        <p className="text-2xl font-black text-stone-950">
          Connectez-vous pour voir votre liste de courses.
        </p>

        <p className="mx-auto mt-3 max-w-xl text-stone-600">
          Votre liste de courses est liée à votre compte pour pouvoir la retrouver
          plus tard.
        </p>

        <Button to="/auth" className="mt-6">
          Aller à la connexion
        </Button>
      </section>
    )
  }

  return (
    <>
      <style>
        {`
          .print-shopping-list {
            display: none;
          }

          @media print {
            @page {
              size: A4;
              margin: 12mm;
            }

            html,
            body {
              background: white !important;
            }

            header,
            footer,
            .screen-shopping-list {
              display: none !important;
            }

            .print-shopping-list {
              display: block !important;
              color: #22183a !important;
              font-family: Nunito, Arial, sans-serif !important;
            }

            .print-shopping-list * {
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }

            .print-no-break {
              break-inside: avoid;
              page-break-inside: avoid;
            }
          }
        `}
      </style>

      <section className="screen-shopping-list space-y-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="pop-hero">
            <p className="pop-eyebrow">Liste de courses</p>

            <h1 className="pop-title">
              Faites vos courses sans rien oublier
            </h1>

            <p className="mt-5 max-w-xl text-lg leading-8 text-stone-600">
              Les ingrédients ajoutés depuis les recettes et le planning se
              regroupent ici par rayon. Les doublons sont fusionnés pour garder
              une liste simple à lire.
            </p>

            {others && (
              <p className="mt-4 text-base font-black text-stone-900">Partagée avec {others}</p>
            )}

            {visibleItems.length > 0 && (
              <>
                <div className="mt-6 grid grid-cols-3 gap-3">
                  <div className="p-3 md:p-4 rounded-2xl border border-stone-200 bg-white">
                    <p className="text-3xl font-black text-orange-600">
                      {activeLines.length}
                    </p>

                    <p className="mt-1 text-sm font-bold text-stone-700">{activeLines.length > 1 ? 'lignes' : 'ligne'}</p>
                  </div>

                  <div className="p-3 md:p-4 rounded-2xl border border-stone-200 bg-white">
                    <p className="text-3xl font-black text-green-700">
                      {checkedLines.length}
                    </p>

                    <p className="mt-1 text-sm font-bold text-stone-700">
                      {checkedLines.length > 1 ? 'cochées' : 'cochée'}
                    </p>
                  </div>

                  <div className="p-3 md:p-4 rounded-2xl border border-stone-200 bg-white">
                    <p className="text-3xl font-black text-stone-900">
                      {activeCategoryCount}
                    </p>

                    <p className="mt-1 text-sm font-bold text-stone-700">{activeCategoryCount > 1 ? 'rayons' : 'rayon'}</p>
                  </div>
                </div>

                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                  <Button
                    type="button"
                    onClick={handlePrint}
                    disabled={visibleItems.length === 0}
                  >
                    Imprimer la liste
                  </Button>

                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setShowCheckedItems((current) => !current)}
                  >
                    {showCheckedItems ? 'Masquer les cochés' : 'Afficher les cochés'}
                  </Button>

                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleDeleteCheckedItems}
                    disabled={checkedItems.length === 0}
                  >
                    Supprimer les cochés
                  </Button>

                  <Button
                    type="button"
                    variant="danger"
                    onClick={handleDeleteAllItems}
                    disabled={visibleItems.length === 0}
                  >
                    Vider la liste
                  </Button>
                </div>
              </>
            )}

          </div>

          <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
            <p className="pop-eyebrow">
              Ajouter rapidement
            </p>

            <h2 className="mt-2 text-stone-950 text-2xl">
              Ajouter un ingrédient
            </h2>

            <p className="mt-2 text-stone-600">
              Pratique pour ajouter ce qui ne vient pas directement d’une
              recette.
            </p>

            <form onSubmit={handleAddItem} className="mt-6 flex flex-col gap-3">
              <input
                value={newItemText}
                onChange={(event) => {
                  setNewItemText(event.target.value)
                  setErrorMessage('')
                  setSuccessMessage('')
                }}
                aria-label="Ajouter un article à la liste" placeholder="Exemple : 6 œufs, 500 g pâtes, lait..."
                className="pop-field"
              />

              <Button type="submit" size="lg">
                Ajouter à la liste
              </Button>
            </form>

            <UsualItems
              habits={usualItems}
              onAdd={(text) => userId && addTexts([text], userId)}
              onForget={(text) => changeHabits(habits.filter((habit) => habit.text !== text))}
            />

            {checkedLines.length > 0 ? (
              <BudgetHandoffCard checkedCount={checkedLines.length} />
            ) : (
              <div className="mt-6 rounded-2xl bg-orange-50 p-5 text-sm leading-7 text-orange-900">
                <p className="font-black">Astuce</p>

                <p>
                  Si vous ajoutez plusieurs fois la même recette dans le planning,
                  les quantités se regroupent ici automatiquement.
                </p>
              </div>
            )}
          </div>
        </div>

        {successMessage && <Alert tone="success">{successMessage}</Alert>}

        {errorMessage && <Alert tone="error">{errorMessage}</Alert>}

        {loading ? (
          <div className="space-y-3 bg-white rounded-3xl shadow-sm p-5 md:p-6">
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="flex items-center gap-3">
                <Skeleton className="h-6 w-6 rounded-md" />
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="h-4 w-12" />
              </div>
            ))}
          </div>
        ) : visibleItems.length === 0 ? (
          <EmptyState
            mipop={{ nom: 'miam', pose: 'surprise' }}
            title="Rien à acheter pour l’instant"
            description="Ajoutez un ingrédient à la main, ou envoyez une recette depuis sa fiche ou le planning pour générer automatiquement vos courses."
            action={<Button to="/recipes">Parcourir les recettes</Button>}
          />
        ) : (
          <div className="space-y-8">
            <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="pop-eyebrow">
                    À acheter
                  </p>

                  <h2 className="text-stone-950 text-2xl">
                    Courses restantes
                  </h2>
                </div>

                <p className="rounded-full bg-orange-50 px-4 py-2 text-sm font-black text-orange-700">
                  {activeLines.length} ligne{activeLines.length > 1 ? 's' : ''}
                </p>
              </div>

              {activeSections.length === 0 ? (
                <div className="flex flex-col items-center gap-4 rounded-2xl bg-green-50 p-6 text-center text-green-800 sm:flex-row sm:gap-6 sm:text-left">
                  <Mipop nom="miam" pose="joie" decoratif immediat className="h-28 w-auto shrink-0 sm:h-32" />

                  <div>
                    <p className="font-black">Tout est dans le panier.</p>

                    <p className="mt-1 text-sm">
                      Vous pouvez supprimer les ingrédients cochés ou garder
                      l’historique pour le moment.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {activeSections.map((section) => (
                    <article
                      key={section.category}
                      className="p-5 rounded-2xl border border-stone-200 bg-stone-50"
                    >
                      <div className="mb-4 flex items-center justify-between gap-4">
                        <div>
                          <p className="text-2xl">{section.categoryEmoji}</p>

                          <h3 className="mt-1 text-xl text-stone-950">
                            {section.category}
                          </h3>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleSection(section, true)}
                          className="pop-btn pop-btn-secondary pop-btn-sm"
                        >
                          Cocher le rayon
                        </button>
                      </div>

                      <div className="space-y-2">
                        {section.lines.map((line) => (
                          <div
                            key={line.key}
                            className="flex items-center gap-3 px-4 py-3 rounded-2xl border border-stone-200 bg-white"
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleLine(line)}
                              className="h-8 w-8 shrink-0 rounded-full border-2 border-espresso bg-white transition hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-50"
                              aria-label={`Cocher ${line.displayText}`}
                            />

                            <div className="min-w-0 flex-1">
                              <p className="font-black text-stone-900">
                                {line.displayText}
                              </p>

                              {line.items.length > 1 && (
                                <p className="mt-0.5 text-xs font-semibold text-stone-500">
                                  {line.items.length} ajouts regroupés
                                </p>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => handleDeleteLine(line)}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg font-black text-red-500 transition hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                              aria-label={`Retirer ${line.displayText}`}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {showCheckedItems && checkedSections.length > 0 && (
              <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="pop-eyebrow">
                      Déjà pris
                    </p>

                    <h2 className="text-stone-950 text-2xl">
                      Ingrédients cochés
                    </h2>
                  </div>

                  <p className="rounded-full bg-green-50 px-4 py-2 text-sm font-black text-green-700">
                    {checkedLines.length} ligne
                    {checkedLines.length > 1 ? 's' : ''}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {checkedSections.map((section) => (
                    <article
                      key={section.category}
                      className="rounded-3xl bg-green-50 p-5 ring-1 ring-green-100"
                    >
                      <div className="mb-4 flex items-center justify-between gap-4">
                        <div>
                          <p className="text-2xl">{section.categoryEmoji}</p>

                          <h3 className="mt-1 text-xl text-stone-950">
                            {section.category}
                          </h3>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleSection(section, false)}
                          className="pop-btn pop-btn-secondary pop-btn-sm"
                        >
                          Remettre le rayon
                        </button>
                      </div>

                      <div className="space-y-2">
                        {section.lines.map((line) => (
                          <div
                            key={line.key}
                            className="flex items-center gap-3 px-4 py-3 text-sm rounded-2xl border border-stone-200 bg-stone-50"
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleLine(line)}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-100 text-sm font-black text-green-700 transition hover:bg-orange-50 hover:text-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
                              aria-label={`Remettre ${line.displayText}`}
                            >
                              ↩
                            </button>

                            <div className="min-w-0 flex-1">
                              <p className="font-black text-stone-500 line-through decoration-green-600/60">
                                {line.displayText}
                              </p>

                              {line.items.length > 1 && (
                                <p className="mt-0.5 text-xs font-semibold text-stone-500">
                                  {line.items.length} ajouts regroupés
                                </p>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => handleDeleteLine(line)}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg font-black text-red-500 transition hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                              aria-label={`Retirer ${line.displayText}`}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        <ShareListCard userId={user.id} />
      </section>

      <section className="print-shopping-list">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <img
            src={LOGO_SRC}
            alt="Carnet de recettes"
            style={{
              width: 58,
              height: 58,
              objectFit: 'contain',
              borderRadius: 18,
            }}
          />

          <div>
            <p
              style={{
                margin: 0,
                color: '#c2381b',
                fontSize: 11,
                fontWeight: 900,
                letterSpacing: 2,
                textTransform: 'uppercase',
              }}
            >
              Carnet de recettes
            </p>

            <h1
              style={{
                margin: '4px 0 0',
                fontSize: 30,
                lineHeight: 1.1,
                fontWeight: 900,
              }}
            >
              Liste de courses
            </h1>

            <p style={{ margin: '6px 0 0', color: '#6e6482', fontSize: 12 }}>
              Imprimée le {getCurrentDateLabel()}
            </p>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 10,
            marginTop: 22,
            paddingTop: 16,
            borderTop: '1px solid #22183a',
          }}
        >
          <div
            style={{
              border: '1px solid #22183a',
              borderRadius: 14,
              padding: 12,
            }}
          >
            <p
              style={{
                margin: 0,
                color: '#c2381b',
                fontSize: 24,
                fontWeight: 900,
              }}
            >
              {activeLines.length}
            </p>

            <p style={{ margin: '4px 0 0', fontSize: 12, fontWeight: 700 }}>
              {activeLines.length > 1 ? 'lignes' : 'ligne'} à acheter
            </p>
          </div>

          <div
            style={{
              border: '1px solid #22183a',
              borderRadius: 14,
              padding: 12,
            }}
          >
            <p
              style={{
                margin: 0,
                color: '#1e7a50',
                fontSize: 24,
                fontWeight: 900,
              }}
            >
              {checkedLines.length}
            </p>

            <p style={{ margin: '4px 0 0', fontSize: 12, fontWeight: 700 }}>
              {checkedLines.length > 1 ? 'lignes cochées' : 'ligne cochée'}
            </p>
          </div>

          <div
            style={{
              border: '1px solid #22183a',
              borderRadius: 14,
              padding: 12,
            }}
          >
            <p
              style={{
                margin: 0,
                color: '#22183a',
                fontSize: 24,
                fontWeight: 900,
              }}
            >
              {activeCategoryCount}
            </p>

            <p style={{ margin: '4px 0 0', fontSize: 12, fontWeight: 700 }}>
              {activeCategoryCount > 1 ? 'rayons' : 'rayon'}
            </p>
          </div>
        </div>

        <div style={{ marginTop: 26 }}>
          <p
            style={{
              margin: 0,
              color: '#c2381b',
              fontSize: 11,
              fontWeight: 900,
              letterSpacing: 1.5,
              textTransform: 'uppercase',
            }}
          >
            À acheter
          </p>

          <h2
            style={{
              margin: '4px 0 14px',
              fontSize: 22,
              fontWeight: 900,
            }}
          >
            Liste organisée par rayon
          </h2>

          {activeSections.length === 0 ? (
            <div
              style={{
                border: '1px solid #22183a',
                borderRadius: 14,
                padding: 16,
                color: '#1e7a50',
                fontWeight: 800,
              }}
            >
              Tout est déjà coché.
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 12,
              }}
            >
              {activeSections.map((section) => (
                <div
                  key={section.category}
                  className="print-no-break"
                  style={{
                    border: '1px solid #22183a',
                    borderRadius: 16,
                    padding: 14,
                  }}
                >
                  <p
                    style={{
                      margin: 0,
                      color: '#c2381b',
                      fontSize: 12,
                      fontWeight: 900,
                    }}
                  >
                    {section.categoryEmoji} {section.category}
                  </p>

                  <ul
                    style={{
                      margin: '10px 0 0',
                      paddingLeft: 18,
                      color: '#22183a',
                      fontSize: 14,
                      lineHeight: 1.8,
                      fontWeight: 700,
                    }}
                  >
                    {section.lines.map((line) => (
                      <li key={line.key}>□ {line.displayText}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>

        {checkedSections.length > 0 && (
          <div style={{ marginTop: 26 }}>
            <p
              style={{
                margin: 0,
                color: '#1e7a50',
                fontSize: 11,
                fontWeight: 900,
                letterSpacing: 1.5,
                textTransform: 'uppercase',
              }}
            >
              Déjà pris
            </p>

            <h2
              style={{
                margin: '4px 0 14px',
                fontSize: 22,
                fontWeight: 900,
              }}
            >
              Ingrédients cochés
            </h2>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 10,
              }}
            >
              {checkedSections.map((section) => (
                <div
                  key={section.category}
                  className="print-no-break"
                  style={{
                    border: '1px solid #22183a',
                    borderRadius: 14,
                    padding: 12,
                  }}
                >
                  <p
                    style={{
                      margin: 0,
                      color: '#1e7a50',
                      fontSize: 12,
                      fontWeight: 900,
                    }}
                  >
                    {section.categoryEmoji} {section.category}
                  </p>

                  <ul
                    style={{
                      margin: '10px 0 0',
                      paddingLeft: 18,
                      color: '#6e6482',
                      fontSize: 13,
                      lineHeight: 1.7,
                      fontWeight: 700,
                      textDecoration: 'line-through',
                    }}
                  >
                    {section.lines.map((line) => (
                      <li key={line.key}>☑ {line.displayText}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </>
  )
}
