import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'

import Alert from '../ui/Alert'
import Button from '../ui/Button'
import { useDialogs } from '../../context/dialogContext'
import { RowsSkeleton } from '../ui/Skeleton'
import Textarea from '../ui/Textarea'
import { askAccount } from '../../lib/accountReasons'
import { useAuth } from '../../context/useAuth'
import { getProfile, type UserProfile } from '../../services/profiles'
import { releaseRecipeImage, uploadRecipeImage } from '../../services/recipes'
import {
  addReviewReply,
  deleteRecipeReview,
  deleteReviewReply,
  getAverageRating,
  getRecipeReviews,
  saveRecipeReview,
  toggleReviewLike,
  type RecipeReview,
  type RecipeReviewReply,
} from '../../services/reviews'

type RecipeReviewsProps = {
  recipeId: number
}

function renderStars(rating: number) {
  return Array.from({ length: 5 }, (_, index) => {
    const starValue = index + 1
    return starValue <= rating ? '★' : '☆'
  }).join('')
}

function formatComment(comment: string) {
  return comment
    .replace(/\s*\/{3,}\s*/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

async function loadProfilesForReviews(reviews: RecipeReview[]) {
  const uniqueUserIds = Array.from(
    new Set(
      reviews.flatMap((review) => [
        review.userId,
        ...review.replies.map((reply) => reply.userId),
      ]),
    ),
  )

  const profilesByUserId: Record<string, UserProfile | null> = {}

  await Promise.all(
    uniqueUserIds.map(async (reviewUserId) => {
      try {
        profilesByUserId[reviewUserId] = await getProfile(reviewUserId)
      } catch (error) {
        console.error(error)
        profilesByUserId[reviewUserId] = null
      }
    }),
  )

  return profilesByUserId
}

export default function RecipeReviews({ recipeId }: RecipeReviewsProps) {
  const { pathname, search } = useLocation()
  const { confirm } = useDialogs()
  const { user } = useAuth()
  const userId = user?.id

  const [reviews, setReviews] = useState<RecipeReview[]>([])
  const [myReview, setMyReview] = useState<RecipeReview | null>(null)

  const [reviewProfiles, setReviewProfiles] = useState<
    Record<string, UserProfile | null>
  >({})

  // 0 : pas encore de note choisie.
  const [rating, setRating] = useState(0)
  const [isRatingMissing, setIsRatingMissing] = useState(false)
  const [comment, setComment] = useState('')
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)

  const [replyingReviewId, setReplyingReviewId] = useState<number | null>(null)
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({})

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [likingReviewId, setLikingReviewId] = useState<number | null>(null)
  const [replySavingReviewId, setReplySavingReviewId] = useState<number | null>(
    null,
  )
  const [deletingReplyId, setDeletingReplyId] = useState<number | null>(null)

  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const averageRating = useMemo(() => {
    return getAverageRating(reviews)
  }, [reviews])

  useEffect(() => {
    let ignore = false

    async function loadReviews() {
      try {
        setLoading(true)
        setErrorMessage('')
        setSuccessMessage('')

        const loadedReviews = await getRecipeReviews(recipeId)
        const profilesByUserId = await loadProfilesForReviews(loadedReviews)

        const loadedMyReview = userId
          ? loadedReviews.find((review) => review.userId === userId) ?? null
          : null

        if (!ignore) {
          setReviews(loadedReviews)
          setMyReview(loadedMyReview)
          setReviewProfiles(profilesByUserId)

          if (loadedMyReview) {
            setRating(loadedMyReview.rating)
            setComment(loadedMyReview.comment)
            setPhotoPreview(loadedMyReview.imageUrl)
          } else {
            setRating(0)
            setComment('')
          }
        }
      } catch (error) {
        console.error(error)

        if (!ignore) {
          setErrorMessage('Impossible de charger les avis.')
        }
      } finally {
        if (!ignore) {
          setLoading(false)
        }
      }
    }

    void loadReviews()

    return () => {
      ignore = true
    }
  }, [recipeId, userId])

  function clearMessages() {
    setErrorMessage('')
    setSuccessMessage('')
  }

  function updateReplyDraft(reviewId: number, value: string) {
    setReplyDrafts((currentDrafts) => ({
      ...currentDrafts,
      [reviewId]: value,
    }))
  }

  function getAuthorInfo(authorUserId: string, isMine: boolean) {
    const profile = reviewProfiles[authorUserId]

    const authorName = isMine
      ? profile?.username
        ? `${profile.username} · vous`
        : 'Vous'
      : profile?.username || 'Utilisateur'

    return {
      authorName,
      authorAvatarUrl: profile?.avatarUrl ?? '',
      authorLetter: authorName.charAt(0).toUpperCase() || 'U',
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!userId) return

    if (rating === 0) {
      setIsRatingMissing(true)
      return
    }

    try {
      setSaving(true)
      clearMessages()

      const cleanComment = comment.trim()

      // Nouvelle photo → upload ; photo retirée → `null` ; sinon on n'y touche pas.
      const oldImageUrl = myReview?.imageUrl ?? null
      let imageUrl = photoPreview ? oldImageUrl : null
      if (photoFile) {
        imageUrl = await uploadRecipeImage(photoFile)
      }

      const savedReview = await saveRecipeReview({
        recipeId,
        rating,
        comment: cleanComment,
        imageUrl: imageUrl === oldImageUrl ? undefined : imageUrl,
      })

      if (imageUrl !== oldImageUrl) await releaseRecipeImage(oldImageUrl)

      setPhotoFile(null)
      setPhotoPreview(imageUrl ?? null)

      const existingReview = reviews.find((review) => review.id === savedReview.id)

      const enrichedReview: RecipeReview = {
        ...savedReview,
        likesCount: existingReview?.likesCount ?? savedReview.likesCount ?? 0,
        likedByMe: existingReview?.likedByMe ?? savedReview.likedByMe ?? false,
        replies: existingReview?.replies ?? savedReview.replies ?? [],
      }

      const currentUserProfile = await getProfile(userId).catch((error) => {
        console.error(error)
        return null
      })

      setReviewProfiles((currentProfiles) => ({
        ...currentProfiles,
        [userId]: currentUserProfile,
      }))

      setMyReview(enrichedReview)
      setComment(enrichedReview.comment)

      setReviews((currentReviews) => {
        const reviewAlreadyExists = currentReviews.some(
          (review) => review.id === enrichedReview.id,
        )

        if (reviewAlreadyExists) {
          return currentReviews.map((review) =>
            review.id === enrichedReview.id ? enrichedReview : review,
          )
        }

        return [enrichedReview, ...currentReviews]
      })

      setSuccessMessage(
        myReview ? 'Votre avis a été modifié.' : 'Votre avis a été ajouté.',
      )
    } catch (error) {
      console.error(error)
      setErrorMessage('Impossible d’enregistrer votre avis.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteReview() {
    if (!myReview) return

    const confirmDelete = await confirm({
      title: 'Supprimer votre avis',
      message: 'Voulez-vous vraiment supprimer votre avis ?',
      confirmLabel: 'Supprimer',
      tone: 'danger',
    })

    if (!confirmDelete) return

    try {
      setDeleting(true)
      clearMessages()

      await deleteRecipeReview(myReview.id)
      await releaseRecipeImage(myReview.imageUrl)

      setReviews((currentReviews) =>
        currentReviews.filter((review) => review.id !== myReview.id),
      )

      setMyReview(null)
      setRating(0)
      setComment('')
      setPhotoFile(null)
      setPhotoPreview(null)
      setSuccessMessage('Votre avis a été supprimé.')
    } catch (error) {
      console.error(error)
      setErrorMessage('Impossible de supprimer votre avis.')
    } finally {
      setDeleting(false)
    }
  }

  async function handleToggleLike(review: RecipeReview) {
    if (!userId) {
      setErrorMessage('Connectez-vous pour aimer un commentaire.')
      setSuccessMessage('')
      return
    }

    try {
      setLikingReviewId(review.id)
      clearMessages()

      const nextLikedValue = !review.likedByMe

      await toggleReviewLike(review.id, review.likedByMe)

      setReviews((currentReviews) =>
        currentReviews.map((currentReview) => {
          if (currentReview.id !== review.id) {
            return currentReview
          }

          return {
            ...currentReview,
            likedByMe: nextLikedValue,
            likesCount: Math.max(
              0,
              currentReview.likesCount + (nextLikedValue ? 1 : -1),
            ),
          }
        }),
      )

      setMyReview((currentReview) => {
        if (!currentReview || currentReview.id !== review.id) {
          return currentReview
        }

        return {
          ...currentReview,
          likedByMe: nextLikedValue,
          likesCount: Math.max(
            0,
            currentReview.likesCount + (nextLikedValue ? 1 : -1),
          ),
        }
      })
    } catch (error) {
      console.error(error)
      setErrorMessage('Impossible de modifier le like.')
    } finally {
      setLikingReviewId(null)
    }
  }

  async function handleReplySubmit(
    event: FormEvent<HTMLFormElement>,
    reviewId: number,
  ) {
    event.preventDefault()

    if (!userId) {
      setErrorMessage('Connectez-vous pour répondre à un commentaire.')
      setSuccessMessage('')
      return
    }

    const content = replyDrafts[reviewId]?.trim() ?? ''

    if (!content) {
      setErrorMessage('La réponse ne peut pas être vide.')
      setSuccessMessage('')
      return
    }

    try {
      setReplySavingReviewId(reviewId)
      clearMessages()

      const createdReply = await addReviewReply({
        reviewId,
        content,
      })

      const currentUserProfile = await getProfile(userId).catch((error) => {
        console.error(error)
        return null
      })

      setReviewProfiles((currentProfiles) => ({
        ...currentProfiles,
        [userId]: currentUserProfile,
      }))

      setReviews((currentReviews) =>
        currentReviews.map((review) => {
          if (review.id !== reviewId) {
            return review
          }

          return {
            ...review,
            replies: [...review.replies, createdReply],
          }
        }),
      )

      setReplyDrafts((currentDrafts) => ({
        ...currentDrafts,
        [reviewId]: '',
      }))

      setReplyingReviewId(null)
      setSuccessMessage('Votre réponse a été ajoutée.')
    } catch (error) {
      console.error(error)
      setErrorMessage('Impossible d’ajouter votre réponse.')
    } finally {
      setReplySavingReviewId(null)
    }
  }

  async function handleDeleteReply(reply: RecipeReviewReply) {
    const confirmDelete = await confirm({
      title: 'Supprimer la réponse',
      message: 'Voulez-vous vraiment supprimer cette réponse ?',
      confirmLabel: 'Supprimer',
      tone: 'danger',
    })

    if (!confirmDelete) return

    try {
      setDeletingReplyId(reply.id)
      clearMessages()

      await deleteReviewReply(reply.id)

      setReviews((currentReviews) =>
        currentReviews.map((review) => {
          if (review.id !== reply.reviewId) {
            return review
          }

          return {
            ...review,
            replies: review.replies.filter(
              (currentReply) => currentReply.id !== reply.id,
            ),
          }
        }),
      )

      setSuccessMessage('Votre réponse a été supprimée.')
    } catch (error) {
      console.error(error)
      setErrorMessage('Impossible de supprimer cette réponse.')
    } finally {
      setDeletingReplyId(null)
    }
  }

  if (loading) {
    return <RowsSkeleton rows={3} />
  }

  return (
    <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="pop-eyebrow">Avis de la famille</p>

          <h2 className="mt-1 text-stone-950 text-2xl">
            Notes et commentaires
          </h2>

          <p className="mt-2 text-sm font-medium text-stone-500 md:text-base">
            {reviews.length === 0
              ? 'Aucun avis pour le moment.'
              : `${reviews.length} avis · moyenne ${averageRating}/5`}
          </p>
        </div>

        {reviews.length > 0 && (
          <div className="rounded-2xl bg-cream-100 px-5 py-4 text-left md:text-right">
            <p className="text-xl font-black text-orange-500">
              {renderStars(Math.round(averageRating))}
            </p>

            <p className="mt-1 text-sm font-bold text-stone-600">
              {averageRating}/5
            </p>
          </div>
        )}
      </div>

      {errorMessage && (
        <Alert tone="error" className="mb-5">
          {errorMessage}
        </Alert>
      )}

      {successMessage && (
        <Alert tone="success" className="mb-5">
          {successMessage}
        </Alert>
      )}

      {user ? (
        <form
          onSubmit={handleSubmit}
          className="mb-7 p-5 rounded-2xl border border-stone-200 bg-stone-50"
        >
          <h3 className="text-xl text-stone-950">
            {myReview ? 'Modifier mon avis' : 'Donner mon avis'}
          </h3>

          <p className="mt-1 text-sm font-medium text-stone-500">
            Laissez une note et un petit commentaire sur cette recette.
          </p>

          <div className="mt-5">
            <label className="mb-2 block text-sm font-black text-stone-800">
              Note
            </label>

            <div className="flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={value === rating}
                  onClick={() => {
                    setRating(value)
                    setIsRatingMissing(false)
                  }}
                  className={`rounded-2xl px-4 py-3 text-xl font-black shadow-sm transition ${
                    value <= rating
                      ? 'bg-orange-500 text-espresso hover:bg-orange-400'
                      : 'bg-white text-stone-300 ring-1 ring-bark hover:bg-orange-50 hover:text-orange-400'
                  }`}
                  aria-label={`Mettre ${value} étoile${
                    value > 1 ? 's' : ''
                  }`}
                >
                  ★
                </button>
              ))}
            </div>
            <p role="alert" className="mt-2 text-sm font-bold text-danger-deep empty:hidden">
              {isRatingMissing && 'Choisissez de 1 à 5 étoiles avant de publier.'}
            </p>
          </div>

          <div className="mt-5">
            <label className="mb-2 block text-sm font-black text-stone-800">
              Commentaire
            </label>

            <Textarea
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              rows={4}
              placeholder="Exemple : recette facile, très bonne, parfaite pour le soir..."
              className="text-sm md:text-[15px]"
            />
          </div>

          <div className="mt-5">
            <label className="mb-2 block text-sm font-black text-stone-800">
              Photo du plat <span className="font-medium text-stone-500">(facultatif)</span>
            </label>

            {photoPreview && (
              <div className="mb-3 flex items-center gap-3">
                <img
                  src={photoPreview}
                  alt="Aperçu du plat"
                  className="h-20 w-20 rounded-2xl object-cover ring-1 ring-bark"
                />
                <button
                  type="button"
                  onClick={() => {
                    setPhotoFile(null)
                    setPhotoPreview(null)
                  }}
                  className="pop-btn pop-btn-secondary pop-btn-sm"
                >
                  Retirer la photo
                </button>
              </div>
            )}

            <input
              type="file"
              aria-label="Ajouter une photo à votre avis"
              accept="image/*"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null
                setPhotoFile(file)
                setPhotoPreview(file ? URL.createObjectURL(file) : null)
              }}
              className="block w-full text-sm text-stone-600 file:mr-3 file:rounded-full file:border-0 file:bg-orange-100 file:px-4 file:py-2 file:font-bold file:text-orange-700 hover:file:bg-orange-200"
            />
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <Button type="submit" disabled={saving}>
              {saving
                ? 'Enregistrement...'
                : myReview
                  ? 'Modifier mon avis'
                  : 'Publier mon avis'}
            </Button>

            {myReview && (
              <Button
                type="button"
                variant="danger"
                onClick={handleDeleteReview}
                disabled={deleting}
              >
                {deleting ? 'Suppression...' : 'Supprimer mon avis'}
              </Button>
            )}
          </div>
        </form>
      ) : (
        <div className="mb-7 p-5 rounded-2xl border border-stone-200 bg-stone-50">
          <p className="font-bold text-stone-900">
            Connectez-vous pour donner votre avis.
          </p>

          <p className="mt-1 text-sm text-stone-600">
            Vous pourrez noter la recette, aimer les commentaires et répondre aux
            autres utilisateurs.
          </p>

          <Button to={askAccount('/avis-recette', pathname + search)} className="mt-4">
            Donner mon avis
          </Button>
        </div>
      )}

      {reviews.length === 0 ? (
        <div className="p-6 text-center rounded-2xl border border-stone-200 bg-stone-50">
          <p className="font-bold text-stone-900">
            Aucun commentaire pour le moment.
          </p>

          <p className="mt-2 text-stone-600">
            Soyez le premier à donner votre avis sur cette recette.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => {
            const isMine = userId === review.userId
            const { authorName, authorAvatarUrl, authorLetter } = getAuthorInfo(
              review.userId,
              isMine,
            )

            const formattedComment = formatComment(review.comment)
            const replyDraft = replyDrafts[review.id] ?? ''
            const replyCount = review.replies.length

            return (
              <article
                key={review.id}
                className="p-4 md:p-5 rounded-2xl border border-stone-200 bg-stone-50"
              >
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-orange-500 text-base font-black text-espresso ring-2 ring-white md:h-12 md:w-12">
                    {authorAvatarUrl ? (
                      <img
                        src={authorAvatarUrl}
                        alt={authorName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      authorLetter
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate font-black text-stone-950">
                      {authorName}
                    </p>

                    <p className="text-sm text-stone-500">
                      {new Date(review.updatedAt).toLocaleDateString('fr-FR')}
                    </p>
                  </div>
                </div>

                <div className="mb-3">
                  <p className="text-base font-black text-orange-500 md:text-lg">
                    {renderStars(review.rating)}
                  </p>
                </div>

                {formattedComment.length > 0 ? (
                  <div className="space-y-3 break-words text-sm leading-7 text-stone-700 md:text-[15px]">
                    {formattedComment.map((paragraph, index) => (
                      <p key={`${review.id}-${index}`}>{paragraph}</p>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm italic text-stone-500 md:text-[15px]">
                    Aucun commentaire écrit.
                  </p>
                )}

                {review.imageUrl && (
                  <a
                    href={review.imageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 block w-fit"
                  >
                    <img
                      src={review.imageUrl}
                      alt="Plat réalisé"
                      loading="lazy"
                      className="max-h-64 rounded-2xl object-cover ring-1 ring-bark transition hover:opacity-95"
                    />
                  </a>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-bark pt-4">
                  <button
                    type="button"
                    onClick={() => void handleToggleLike(review)}
                    disabled={likingReviewId === review.id}
                    className={`rounded-full px-4 py-2 text-sm font-black transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      review.likedByMe
                        ? 'bg-orange-500 text-espresso hover:bg-orange-400'
                        : 'bg-white text-orange-700 ring-1 ring-bark hover:bg-orange-50'
                    }`}
                  >
                    {review.likedByMe ? '♥ Aimé' : '♡ J’aime'}
                    {review.likesCount > 0 ? ` · ${review.likesCount}` : ''}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!userId) {
                        setErrorMessage(
                          'Connectez-vous pour répondre à un commentaire.',
                        )
                        setSuccessMessage('')
                        return
                      }

                      setReplyingReviewId((currentReviewId) =>
                        currentReviewId === review.id ? null : review.id,
                      )
                      clearMessages()
                    }}
                    className="pop-btn pop-btn-secondary pop-btn-sm"
                  >
                    Répondre
                    {replyCount > 0 ? ` · ${replyCount}` : ''}
                  </button>
                </div>

                {replyingReviewId === review.id && (
                  <form
                    onSubmit={(event) => handleReplySubmit(event, review.id)}
                    className="mt-4 p-4 rounded-2xl border border-stone-200 bg-white"
                  >
                    <label className="mb-2 block text-sm font-black text-stone-800">
                      Votre réponse
                    </label>

                    <Textarea
                      value={replyDraft}
                      onChange={(event) =>
                        updateReplyDraft(review.id, event.target.value)
                      }
                      rows={3}
                      placeholder={`Répondre à ${authorName.replace(
                        ' · vous',
                        '',
                      )}...`}
                      className="text-sm"
                    />

                    <div className="mt-3 flex flex-wrap gap-3">
                      <Button
                        type="submit"
                        size="sm"
                        disabled={replySavingReviewId === review.id}
                      >
                        {replySavingReviewId === review.id
                          ? 'Publication...'
                          : 'Publier la réponse'}
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => setReplyingReviewId(null)}
                      >
                        Annuler
                      </Button>
                    </div>
                  </form>
                )}

                {review.replies.length > 0 && (
                  <div className="mt-5 space-y-3 border-l-2 border-bark pl-4">
                    {review.replies.map((reply) => {
                      const replyIsMine = userId === reply.userId
                      const replyAuthor = getAuthorInfo(
                        reply.userId,
                        replyIsMine,
                      )

                      const formattedReply = formatComment(reply.content)

                      return (
                        <div
                          key={reply.id}
                          className="p-4 rounded-2xl border border-stone-200 bg-white"
                        >
                          <div className="mb-3 flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-orange-500 text-sm font-black text-espresso ring-2 ring-white">
                              {replyAuthor.authorAvatarUrl ? (
                                <img
                                  src={replyAuthor.authorAvatarUrl}
                                  alt={replyAuthor.authorName}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                replyAuthor.authorLetter
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-black text-stone-950">
                                {replyAuthor.authorName}
                              </p>

                              <p className="text-xs text-stone-500">
                                {new Date(reply.updatedAt).toLocaleDateString(
                                  'fr-FR',
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="space-y-2 break-words text-sm leading-7 text-stone-700">
                            {formattedReply.map((paragraph, index) => (
                              <p key={`${reply.id}-${index}`}>{paragraph}</p>
                            ))}
                          </div>

                          {replyIsMine && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteReply(reply)}
                              disabled={deletingReplyId === reply.id}
                              className="mt-3 text-xs font-black text-red-600 underline transition hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {deletingReplyId === reply.id
                                ? 'Suppression...'
                                : 'Supprimer ma réponse'}
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}