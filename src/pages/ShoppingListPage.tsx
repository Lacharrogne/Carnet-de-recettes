import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { onReturn } from '../lib/onReturn'

import Alert from '../components/ui/Alert'
import Button from '../components/ui/Button'
import BudgetHandoffCard from '../components/shopping/BudgetHandoffCard'
import { useDialogs } from '../context/dialogContext'
import EmptyState from '../components/ui/EmptyState'
import { Skeleton } from '../components/ui/Skeleton'
import { LOGO_SRC } from '../data/brand'
import {
  buildShoppingLines,
  getCurrentDateLabel,
  groupLinesByCategory,
  type ShoppingLine,
  type ShoppingSection,
} from '../lib/shoppingAggregation'
import { useAuth } from '../context/useAuth'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import {
  addShoppingListItem,
  deleteAllShoppingListItems,
  deleteCheckedShoppingListItems,
  deleteShoppingListItem,
  getShoppingListItems,
  type ShoppingListItem,
  updateShoppingListItemChecked,
} from '../services/shoppingList'

export default function ShoppingListPage() {
  const { confirm } = useDialogs()
  useDocumentTitle('Liste de courses')
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [items, setItems] = useState<ShoppingListItem[]>([])
  const [newItemText, setNewItemText] = useState('')
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null)

  const [adding, setAdding] = useState(false)
  const [bulkActionLoading, setBulkActionLoading] = useState(false)

  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [showCheckedItems, setShowCheckedItems] = useState(true)

  useEffect(() => {
    let ignore = false

    if (!userId) {
      return () => {
        ignore = true
      }
    }

    getShoppingListItems()
      .then((data) => {
        if (!ignore) {
          setItems(data)
          setLoadedUserId(userId)
          setErrorMessage('')
        }
      })
      .catch((error) => {
        console.error(error)

        if (!ignore) {
          setItems([])
          setLoadedUserId(userId)
          setErrorMessage('Impossible de charger la liste de courses.')
        }
      })

    return () => {
      ignore = true
    }
  }, [userId])

  // La liste a pu changer sur un autre appareil : on la relit au retour.
  useEffect(() => {
    if (!userId) return

    return onReturn((isIdle) => {
      getShoppingListItems()
        .then((data) => {
          if (isIdle()) setItems(data)
        })
        .catch(() => {
          // Pas de réseau au retour : la liste affichée reste utilisable.
        })
    })
  }, [userId])

  const visibleItems = useMemo(
    () => (userId && loadedUserId === userId ? items : []),
    [userId, loadedUserId, items],
  )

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

  const loading = !!userId && loadedUserId !== userId

  async function handleAddItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const cleanedText = newItemText.trim()

    if (!cleanedText) {
      setErrorMessage('Écrivez un ingrédient avant de l’ajouter.')
      return
    }

    try {
      setAdding(true)
      setErrorMessage('')
      setSuccessMessage('')

      const createdItem = await addShoppingListItem(cleanedText)

      setItems((currentItems) => [createdItem, ...currentItems])
      setNewItemText('')
      setSuccessMessage('Ingrédient ajouté à votre liste de courses.')
    } catch (error) {
      console.error(error)
      setSuccessMessage('')
      setErrorMessage('Impossible d’ajouter cet ingrédient.')
    } finally {
      setAdding(false)
    }
  }

  async function handleToggleLine(line: ShoppingLine) {
    try {
      setBulkActionLoading(true)
      setErrorMessage('')
      setSuccessMessage('')

      const nextCheckedValue = !line.checked

      const updatedItems = await Promise.all(
        line.items.map((item) =>
          updateShoppingListItemChecked(item.id, nextCheckedValue),
        ),
      )

      setItems((currentItems) =>
        currentItems.map((currentItem) => {
          const updatedItem = updatedItems.find(
            (item) => item.id === currentItem.id,
          )

          return updatedItem ?? currentItem
        }),
      )
    } catch (error) {
      console.error(error)
      setErrorMessage('Impossible de modifier cet ingrédient.')
    } finally {
      setBulkActionLoading(false)
    }
  }

  async function handleToggleSection(section: ShoppingSection, checked: boolean) {
    try {
      setBulkActionLoading(true)
      setErrorMessage('')
      setSuccessMessage('')

      const sectionItems = section.lines.flatMap((line) => line.items)

      const updatedItems = await Promise.all(
        sectionItems.map((item) =>
          updateShoppingListItemChecked(item.id, checked),
        ),
      )

      setItems((currentItems) =>
        currentItems.map((currentItem) => {
          const updatedItem = updatedItems.find(
            (item) => item.id === currentItem.id,
          )

          return updatedItem ?? currentItem
        }),
      )
    } catch (error) {
      console.error(error)
      setErrorMessage('Impossible de modifier ce rayon.')
    } finally {
      setBulkActionLoading(false)
    }
  }

  async function handleDeleteLine(line: ShoppingLine) {
    const confirmDelete = await confirm({
      title: 'Supprimer l’ingrédient',
      message: `Retirer « ${line.displayText} » de la liste de courses ?`,
      confirmLabel: 'Supprimer',
      tone: 'danger',
    })

    if (!confirmDelete) {
      return
    }

    try {
      setBulkActionLoading(true)
      setErrorMessage('')
      setSuccessMessage('')

      await Promise.all(line.items.map((item) => deleteShoppingListItem(item.id)))

      const deletedIds = new Set(line.items.map((item) => item.id))

      setItems((currentItems) =>
        currentItems.filter((item) => !deletedIds.has(item.id)),
      )
    } catch (error) {
      console.error(error)
      setErrorMessage('Impossible de supprimer cet ingrédient.')
    } finally {
      setBulkActionLoading(false)
    }
  }

  async function handleDeleteCheckedItems() {
    if (checkedItems.length === 0) {
      return
    }

    const confirmDelete = await confirm({
      title: 'Supprimer les articles cochés',
      message: 'Supprimer tous les ingrédients cochés de la liste ?',
      confirmLabel: 'Supprimer',
      tone: 'danger',
    })

    if (!confirmDelete) {
      return
    }

    try {
      setBulkActionLoading(true)
      setErrorMessage('')
      setSuccessMessage('')

      await deleteCheckedShoppingListItems()

      setItems((currentItems) =>
        currentItems.filter((currentItem) => !currentItem.checked),
      )

      setSuccessMessage('Les ingrédients cochés ont été supprimés.')
    } catch (error) {
      console.error(error)
      setSuccessMessage('')
      setErrorMessage('Impossible de supprimer les ingrédients cochés.')
    } finally {
      setBulkActionLoading(false)
    }
  }

  async function handleDeleteAllItems() {
    if (visibleItems.length === 0) {
      return
    }

    const confirmDelete = await confirm({
      title: 'Vider la liste',
      message: 'Voulez-vous vraiment vider toute la liste de courses ?',
      confirmLabel: 'Tout vider',
      tone: 'danger',
    })

    if (!confirmDelete) {
      return
    }

    try {
      setBulkActionLoading(true)
      setErrorMessage('')
      setSuccessMessage('')

      await deleteAllShoppingListItems()

      setItems([])
      setSuccessMessage('La liste de courses a été vidée.')
    } catch (error) {
      console.error(error)
      setSuccessMessage('')
      setErrorMessage('Impossible de vider la liste de courses.')
    } finally {
      setBulkActionLoading(false)
    }
  }

  function handlePrint() {
    window.print()
  }

  if (!user) {
    return (
      <section className="rounded-[2rem] bg-white px-6 py-10 text-center shadow-sm ring-1 ring-bark">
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
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="rounded-[2.5rem] bg-cream-50 p-8 shadow-sm ring-1 ring-bark">
            <div className="mb-6 flex w-fit items-center gap-3 rounded-full bg-cream-300 px-4 py-2 text-sm font-bold text-orange-700">
              <span>🛒</span>
              <span>Liste de courses</span>
            </div>

            <h1 className="text-4xl font-black leading-tight text-stone-950 md:text-6xl">
              Faites vos courses sans rien oublier.
            </h1>

            <p className="mt-5 max-w-xl text-lg leading-8 text-stone-600">
              Les ingrédients ajoutés depuis les recettes et le planning se
              regroupent ici par rayon. Les doublons sont fusionnés pour garder
              une liste simple à lire.
            </p>

            <div className="mt-8 grid grid-cols-3 gap-3">
              <div className="rounded-[1.5rem] bg-white p-4 shadow-sm ring-1 ring-bark">
                <p className="text-3xl font-black text-orange-600">
                  {activeLines.length}
                </p>

                <p className="mt-1 text-sm font-bold text-stone-700">lignes</p>
              </div>

              <div className="rounded-[1.5rem] bg-white p-4 shadow-sm ring-1 ring-bark">
                <p className="text-3xl font-black text-green-700">
                  {checkedLines.length}
                </p>

                <p className="mt-1 text-sm font-bold text-stone-700">
                  cochées
                </p>
              </div>

              <div className="rounded-[1.5rem] bg-white p-4 shadow-sm ring-1 ring-bark">
                <p className="text-3xl font-black text-stone-900">
                  {activeCategoryCount}
                </p>

                <p className="mt-1 text-sm font-bold text-stone-700">rayons</p>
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
                disabled={checkedItems.length === 0 || bulkActionLoading}
              >
                Supprimer les cochés
              </Button>

              <Button
                type="button"
                variant="danger"
                onClick={handleDeleteAllItems}
                disabled={visibleItems.length === 0 || bulkActionLoading}
              >
                Vider la liste
              </Button>
            </div>
          </div>

          <div className="rounded-[2.5rem] bg-white p-6 shadow-sm ring-1 ring-bark">
            <p className="text-sm font-black uppercase tracking-wide text-orange-600">
              Ajouter rapidement
            </p>

            <h2 className="mt-2 text-3xl font-black text-stone-950">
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
                className="w-full rounded-2xl bg-white px-5 py-4 font-semibold text-cacao ring-2 ring-bark outline-none transition placeholder:text-hazel focus:bg-card focus:ring-2 focus:ring-bark focus:shadow-md"
              />

              <Button type="submit" size="lg" disabled={adding}>
                {adding ? 'Ajout en cours...' : 'Ajouter à la liste'}
              </Button>
            </form>

            {checkedLines.length > 0 ? (
              <BudgetHandoffCard checkedCount={checkedLines.length} />
            ) : (
              <div className="mt-6 rounded-[1.5rem] bg-orange-50 p-5 text-sm leading-7 text-orange-900">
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
          <div className="space-y-3 rounded-[2rem] bg-white p-6 shadow-sm ring-1 ring-bark sm:p-8">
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
            tone="sage"
            emoji="🧺"
            title="Votre liste est vide"
            description="Ajoutez un ingrédient à la main, ou envoyez une recette depuis sa fiche ou le planning pour générer automatiquement vos courses."
            action={<Button to="/recipes">Parcourir les recettes</Button>}
          />
        ) : (
          <div className="space-y-8">
            <section className="rounded-[2.5rem] bg-white p-6 shadow-sm ring-1 ring-bark">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-black uppercase tracking-wide text-orange-600">
                    À acheter
                  </p>

                  <h2 className="text-3xl font-black text-stone-950">
                    Courses restantes
                  </h2>
                </div>

                <p className="rounded-full bg-orange-50 px-4 py-2 text-sm font-black text-orange-700">
                  {activeLines.length} ligne{activeLines.length > 1 ? 's' : ''}
                </p>
              </div>

              {activeSections.length === 0 ? (
                <div className="rounded-[1.5rem] bg-green-50 p-6 text-green-800">
                  <p className="font-black">Tout est coché.</p>

                  <p className="mt-1 text-sm">
                    Vous pouvez supprimer les ingrédients cochés ou garder
                    l’historique pour le moment.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {activeSections.map((section) => (
                    <article
                      key={section.category}
                      className="rounded-[2rem] bg-cream-50 p-5 shadow-sm ring-1 ring-bark"
                    >
                      <div className="mb-4 flex items-center justify-between gap-4">
                        <div>
                          <p className="text-2xl">{section.categoryEmoji}</p>

                          <h3 className="mt-1 text-xl font-black text-stone-950">
                            {section.category}
                          </h3>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleSection(section, true)}
                          disabled={bulkActionLoading}
                          className="rounded-full bg-white px-4 py-2 text-sm font-black text-green-700 shadow-sm ring-1 ring-green-100 transition hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Cocher le rayon
                        </button>
                      </div>

                      <div className="space-y-2">
                        {section.lines.map((line) => (
                          <div
                            key={line.key}
                            className="flex items-center gap-3 rounded-[1.25rem] bg-white px-4 py-3 shadow-sm ring-1 ring-bark"
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleLine(line)}
                              disabled={bulkActionLoading}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1 ring-bark text-sm font-black text-orange-700 transition hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-50"
                              aria-label={`Cocher ${line.displayText}`}
                            >
                              ✓
                            </button>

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
                              disabled={bulkActionLoading}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg font-black text-red-500 transition hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                              aria-label={`Supprimer ${line.displayText}`}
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
              <section className="rounded-[2.5rem] bg-white p-6 shadow-sm ring-1 ring-green-100">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-black uppercase tracking-wide text-green-700">
                      Déjà pris
                    </p>

                    <h2 className="text-3xl font-black text-stone-950">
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
                      className="rounded-[2rem] bg-green-50 p-5 ring-1 ring-green-100"
                    >
                      <div className="mb-4 flex items-center justify-between gap-4">
                        <div>
                          <p className="text-2xl">{section.categoryEmoji}</p>

                          <h3 className="mt-1 text-xl font-black text-stone-950">
                            {section.category}
                          </h3>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleSection(section, false)}
                          disabled={bulkActionLoading}
                          className="rounded-full bg-white px-4 py-2 text-sm font-black text-orange-700 shadow-sm transition hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Remettre le rayon
                        </button>
                      </div>

                      <div className="space-y-2">
                        {section.lines.map((line) => (
                          <div
                            key={line.key}
                            className="flex items-center gap-3 rounded-[1.25rem] bg-white px-4 py-3 text-sm shadow-sm"
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleLine(line)}
                              disabled={bulkActionLoading}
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
                              disabled={bulkActionLoading}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg font-black text-red-500 transition hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                              aria-label={`Supprimer ${line.displayText}`}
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
              lignes à acheter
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
              lignes cochées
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
              rayons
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
