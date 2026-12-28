import { formatMinutes } from '../lib/kitchenDuration'
import StatCard from '../components/ui/StatCard'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import Alert from '../components/ui/Alert'
import Button from '../components/ui/Button'
import RecipeBadgesPanel, {
  RecipeBadgePill,
} from '../components/badges/RecipeBadgesPanel'
import CursorSelector from '../components/settings/CursorSelector'
import PlayfulToggle from '../components/playful/PlayfulToggle'
import PushCard from '../components/playful/PushCard'
import { supabase } from '../lib/supabase'
import RemindersToggle from '../components/playful/RemindersToggle'
import NutritionPreference from '../components/settings/NutritionPreference'
import RecipeVisibilitySettings from '../components/settings/RecipeVisibilitySettings'
import { ProfileSkeleton } from '../components/ui/Skeleton'
import { getRecipePublicationBadge } from '../data/recipeBadges'
import { useAuth } from '../context/useAuth'
import { leaveAccount } from '../lib/leaveAccount'
import { useToast } from '../context/useToast'
import { getFavoriteRecipes } from '../services/favorites'
import {
  getProfile,
  saveProfile,
  eraseAvatar,
  uploadProfileAvatar,
  type UserProfile,
} from '../services/profiles'
import { getMyRecipes } from '../services/recipes'
import type { Recipe } from '../types/recipe'

export default function ProfilePage() {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [myRecipes, setMyRecipes] = useState<Recipe[]>([])
  const [favoriteRecipes, setFavoriteRecipes] = useState<Recipe[]>([])
  const [profile, setProfile] = useState<UserProfile | null>(null)

  const [username, setUsername] = useState('')
  const [bio, setBio] = useState('')
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [isPhotoRemoved, setIsPhotoRemoved] = useState(false)
  const photoInput = useRef<HTMLInputElement>(null)

  const [loadedUserId, setLoadedUserId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [isEditing, setIsEditing] = useState(false)

  const [successMessage, setSuccessMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  const userId = user?.id
  const loading = Boolean(userId) && loadedUserId !== userId

  const avatarPreviewUrl = useMemo(() => {
    if (!avatarFile) return null

    return URL.createObjectURL(avatarFile)
  }, [avatarFile])

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl)
      }
    }
  }, [avatarPreviewUrl])

  useEffect(() => {
    let ignore = false

    if (!userId) return

    Promise.all([getMyRecipes(), getFavoriteRecipes(), getProfile(userId)])
      .then(([ownRecipes, favorites, userProfile]) => {
        if (ignore) return

        setMyRecipes(ownRecipes)
        setFavoriteRecipes(favorites)

        if (userProfile) {
          setProfile(userProfile)
          setUsername(userProfile.username)
          setBio(userProfile.bio)
        } else {
          setUsername('')
          setBio('')
        }
      })
      .catch((error) => {
        if (ignore) return

        console.error(error)
        setErrorMessage('Impossible de charger les informations du profil.')
      })
      .finally(() => {
        if (!ignore) {
          setLoadedUserId(userId)
        }
      })

    return () => {
      ignore = true
    }
  }, [userId])

  const latestRecipes = useMemo(() => {
    return myRecipes.slice(0, 3)
  }, [myRecipes])

  const usedCategories = useMemo(() => {
    return new Set(myRecipes.map((recipe) => recipe.category)).size
  }, [myRecipes])

  const displayedName = profile?.username || username || user?.email || 'Profil'
  const displayedAvatarUrl = avatarPreviewUrl ?? (isPhotoRemoved ? '' : profile?.avatarUrl) ?? ''
  const avatarLetter = displayedName.charAt(0).toUpperCase()

  // Les badges récompensent les recettes partagées, pas les privées.
  const sharedCount = myRecipes.filter((recipe) => recipe.status === 'published').length
  const currentBadge = getRecipePublicationBadge(sharedCount)
  const profileBadgeEmoji = currentBadge?.emoji ?? '🍳'
  const profileBadgeName = currentBadge?.name ?? 'Aucun badge débloqué'

  const { showToast } = useToast()

  async function handleLogout() {
    if (!(await leaveAccount())) {
      showToast({ message: 'La déconnexion a besoin du réseau. Réessayez une fois connecté.', tone: 'error' })
      return
    }
    navigate('/')
  }

  function cancelEdit() {
    setIsEditing(false)
    setSuccessMessage('')
    setErrorMessage('')
    setAvatarFile(null)
    setIsPhotoRemoved(false)

    if (profile) {
      setUsername(profile.username)
      setBio(profile.bio)
    } else {
      setUsername('')
      setBio('')
    }
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!userId) return

    try {
      setSaving(true)
      setErrorMessage('')
      setSuccessMessage('')

      const previousUrl = profile?.avatarUrl ?? ''
      let avatarUrl = isPhotoRemoved ? '' : previousUrl

      if (avatarFile) {
        avatarUrl = await uploadProfileAvatar(userId, avatarFile)
      }

      const savedProfile = await saveProfile({
        userId,
        username: username.trim(),
        bio: bio.trim(),
        avatarUrl,
      })

      if (previousUrl && previousUrl !== savedProfile.avatarUrl) {
        void eraseAvatar(previousUrl, user?.user_metadata.avatar_url)
      }

      setProfile(savedProfile)
      setUsername(savedProfile.username)
      setBio(savedProfile.bio)
      setAvatarFile(null)
      setIsPhotoRemoved(false)
      setSuccessMessage('Profil mis à jour avec succès.')
      setIsEditing(false)
    } catch (error) {
      console.error(error)

      if (error instanceof Error) {
        setErrorMessage(error.message)
      } else {
        setErrorMessage('Impossible de sauvegarder le profil.')
      }
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <ProfileSkeleton />
  }

  if (!user) {
    return (
      <section className="bg-white text-center rounded-3xl shadow-sm p-5 md:p-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-orange-50 text-3xl">
          👤
        </div>

        <p className="mt-5 text-xl font-black text-stone-950">
          Vous n’êtes pas connecté.
        </p>

        <p className="mt-2 text-stone-600">
          Connectez-vous pour retrouver votre carnet de recettes.
        </p>

        <Button to="/auth" className="mt-6">
          Se connecter
        </Button>
      </section>
    )
  }

  return (
    <section className="space-y-8">
      <div className="pop-hero">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex flex-col gap-6 md:flex-row md:items-center">
            <div className="relative w-fit shrink-0">
              <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full bg-orange-600 text-4xl font-black text-white shadow-sm ring-4 ring-white">
                {displayedAvatarUrl ? (
                  <img
                    src={displayedAvatarUrl}
                    alt={displayedName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  avatarLetter
                )}
              </div>

              <div
                title={profileBadgeName}
                className="absolute -bottom-2 -right-2 flex h-10 w-10 items-center justify-center rounded-full bg-white text-xl shadow-sm ring-1 ring-bark"
              >
                {profileBadgeEmoji}
              </div>
            </div>

            <div>
              <p className="pop-eyebrow">Espace personnel</p>

              <h1 className="pop-title mt-2">
                {displayedName}
              </h1>

              <div className="mt-3">
                <RecipeBadgePill recipeCount={sharedCount} />
              </div>

              <p className="mt-3 text-stone-600">
                Connecté avec&nbsp;:{' '}
                <span className="break-all font-bold text-stone-900">{user.email}</span>
              </p>

              {profile?.bio ? (
                <p className="mt-4 max-w-2xl leading-7 text-stone-600">
                  {profile.bio}
                </p>
              ) : (
                <p className="mt-4 max-w-2xl leading-7 text-stone-700">
                  Ajoutez une petite bio pour personnaliser votre profil.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Button
              type="button"
              onClick={() => {
                setIsEditing((current) => !current)
                setSuccessMessage('')
                setErrorMessage('')
              }}
            >
              {isEditing ? 'Fermer' : 'Modifier le profil'}
            </Button>

            <Button
              type="button"
              variant="secondary"
              onClick={handleLogout}
            >
              Déconnexion
            </Button>
          </div>
        </div>
      </div>

      {errorMessage && <Alert tone="error">{errorMessage}</Alert>}

      {successMessage && <Alert tone="success">{successMessage}</Alert>}

      {isEditing && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-3xl shadow-sm p-5 md:p-6"
        >
          <div className="mb-6">
            <p className="pop-eyebrow">Profil public</p>

            <h2 className="mt-1 text-stone-950 text-2xl">
              Modifier mes informations
            </h2>

            <p className="mt-2 text-stone-600">
              Ajoutez un pseudo, une bio et une photo de profil pour rendre votre
              espace plus personnel.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-[0.35fr_0.65fr]">
            <div>
              <label className="mb-3 block font-bold text-stone-900">
                Photo de profil
              </label>

              <div className="flex h-40 w-40 items-center justify-center overflow-hidden rounded-full bg-orange-600 text-5xl font-black text-white ring-4 ring-bark">
                {displayedAvatarUrl ? (
                  <img
                    src={displayedAvatarUrl}
                    alt="Aperçu du profil"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  avatarLetter
                )}
              </div>

              <input
                ref={photoInput}
                type="file"
                aria-label="Changer la photo de profil"
                accept="image/*"
                onChange={(event) =>
                  setAvatarFile(event.target.files?.[0] ?? null)
                }
                className="mt-5 pop-field text-sm"
              />

              {displayedAvatarUrl && (
                <button
                  type="button"
                  onClick={() => {
                    if (photoInput.current) photoInput.current.value = ''
                    setAvatarFile(null)
                    setIsPhotoRemoved(true)
                  }}
                  className="pop-btn pop-btn-secondary pop-btn-sm mt-3"
                >
                  Retirer la photo
                </button>
              )}

              <p className="mt-2 text-sm text-stone-500">
                Format image, 2 Mo maximum.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5">
              <div>
                <label className="mb-2 block font-bold text-stone-900">
                  Pseudo
                </label>

                <input
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="Exemple : Julie, Cuisine du dimanche..."
                  className="pop-field"
                />
              </div>

              <div>
                <label className="mb-2 block font-bold text-stone-900">
                  Bio
                </label>

                <textarea
                  value={bio}
                  onChange={(event) => setBio(event.target.value)}
                  rows={5}
                  placeholder="Une petite description de votre profil..."
                  className="pop-field"
                />
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button type="submit" disabled={saving}>
              {saving ? 'Sauvegarde...' : 'Enregistrer le profil'}
            </Button>

            <Button
              type="button"
              variant="secondary"
              onClick={cancelEdit}
              disabled={saving}
            >
              Annuler
            </Button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-3 gap-2 md:gap-4">
        <StatCard
          title="Recettes créées"
          value={myRecipes.length}
          icon="📖"
          variant="amber"
        />

        <StatCard
          title="Favoris"
          value={favoriteRecipes.length}
          icon="♥"
          variant="emerald"
        />

        <StatCard
          title="Catégories utilisées"
          value={usedCategories}
          icon="🏷️"
          variant="violet"
        />
      </div>

      <RecipeBadgesPanel recipeCount={sharedCount} />

      <RecipeVisibilitySettings />

      <NutritionPreference />

      <CursorSelector />

      <PlayfulToggle />
      <RemindersToggle />
      {user && (
        <PushCard
          db={supabase}
          carnet="recettes"
          userId={user.id}
          description="Les jours où un repas est au planning, une notification vous rappelle le menu du midi et du soir, même carnet fermé."
          defaultHour={10}
        />
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
        <Link
          to="/add-recipe"
          className="rounded-3xl bg-orange-500 p-6 text-espresso shadow-sm transition hover:-translate-y-1 hover:bg-orange-400 hover:shadow-md"
        >
          <p className="text-3xl">➕</p>

          <h2 className="mt-4 text-xl">Ajouter une recette</h2>

          <p className="mt-2 text-espresso/90">
            Créer une nouvelle recette dans le carnet.
          </p>
        </Link>

        <Link
          to="/my-recipes"
          className="rounded-3xl bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:bg-white hover:shadow-md"
        >
          <p className="text-3xl">📖</p>

          <h2 className="mt-4 text-xl text-stone-950">
            Mes recettes
          </h2>

          <p className="mt-2 text-stone-600">
            Voir et modifier les recettes que vous avez créées.
          </p>
        </Link>

        <Link
          to="/favorites"
          className="rounded-3xl bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:bg-white hover:shadow-md"
        >
          <p className="text-3xl">♥</p>

          <h2 className="mt-4 text-xl text-stone-950">Favoris</h2>

          <p className="mt-2 text-stone-600">
            Retrouver les recettes enregistrées en favoris.
          </p>
        </Link>

        <Link
          to="/shopping-list"
          className="rounded-3xl bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:bg-white hover:shadow-md"
        >
          <p className="text-3xl">🛒</p>

          <h2 className="mt-4 text-xl text-stone-950">
            Liste de courses
          </h2>

          <p className="mt-2 text-stone-600">
            Préparer les ingrédients à acheter.
          </p>
        </Link>
      </div>

      <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="pop-eyebrow">Activité récente</p>

            <h2 className="mt-1 text-stone-950 text-2xl">
              Mes dernières recettes
            </h2>
          </div>

          <Link
            to="/my-recipes"
            className="hidden font-bold text-orange-700 transition hover:text-orange-800 md:block"
          >
            Tout voir →
          </Link>
        </div>

        {latestRecipes.length === 0 ? (
          <div className="rounded-3xl bg-cream-100 p-6 text-center">
            <p className="font-bold text-stone-900">
              Aucune recette créée pour le moment.
            </p>

            <p className="mt-2 text-stone-600">
              Ajoutez votre première recette pour commencer votre carnet.
            </p>

            <Button to="/add-recipe" className="mt-4">
              Ajouter ma première recette
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {latestRecipes.map((recipe) => (
              <Link
                key={recipe.id}
                to={`/recipes/${recipe.id}`}
                className="overflow-hidden rounded-3xl bg-white transition hover:-translate-y-1 hover:shadow-md"
              >
                <div className="flex h-36 items-center justify-center bg-orange-50">
                  {recipe.imageUrl ? (
                    <img
                      src={recipe.imageUrl}
                      alt={recipe.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-5xl">{recipe.image || '🍽️'}</span>
                  )}
                </div>

                <div className="p-4">
                  <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-700">
                    {recipe.category}
                  </span>

                  <h3 className="mt-3 text-stone-950">
                    {recipe.title}
                  </h3>

                  <p className="mt-2 text-sm text-stone-500">
                    {formatMinutes(recipe.prepTime + recipe.cookTime)} · {recipe.servings}{' '}
                    pers.
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}