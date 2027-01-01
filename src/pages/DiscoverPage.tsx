import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

import RecipeCard from '../components/recipes/RecipeCard'
import AuthorCard from '../components/social/AuthorCard'
import RelationsSection from '../components/social/RelationsSection'
import Alert from '../components/ui/Alert'
import SectionHeader from '../components/ui/SectionHeader'
import { RecipeCardGridSkeleton } from '../components/ui/Skeleton'
import { useAuth } from '../context/useAuth'
import { discover } from '../lib/discover'
import type { RecipeRating } from '../lib/recipeRatings'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { getMyRecipes, getRecipes } from '../services/recipes'
import { getRecipeRatings } from '../services/reviews'
import { getFollowers, getFollowing, getFriends, getProfilesByUserIds, type Relations, type SocialProfile } from '../services/social'
import type { Recipe } from '../types/recipe'

type Shared = { recipes: Recipe[]; profiles: Map<string, SocialProfile>; ratings: Map<number, RecipeRating> }

/** Recettes partagées avec tout le monde, avec leurs auteurs et leurs notes. Lisible sans compte. */
async function loadShared(): Promise<Shared> {
  const recipes = await getRecipes()
  const { authors, latest } = discover(recipes)
  // Sans les pseudos ou les notes, les recettes restent affichables.
  const [profiles, ratings] = await Promise.all([
    getProfilesByUserIds(authors.map(({ id }) => id)).catch((error) => {
      console.error(error)
      return []
    }),
    getRecipeRatings(latest.map(({ id }) => id)).catch((error) => {
      console.error(error)
      return new Map<number, RecipeRating>()
    }),
  ])
  return { recipes, ratings, profiles: new Map(profiles.map((profile) => [profile.user_id, profile])) }
}

type Mine = { userId: string; relations: Relations | null; canShareOne: boolean }

async function loadMine(userId: string): Promise<Mine> {
  const [relations, recipes] = await Promise.all([
    Promise.all([getFriends(userId), getFollowers(userId), getFollowing(userId)])
      .then(([friends, followers, following]) => ({ friends, followers, following }))
      .catch((error) => {
        console.error(error)
        return null
      }),
    getMyRecipes().catch((error) => {
      console.error(error)
      return []
    }),
  ])
  return { userId, relations, canShareOne: recipes.some(({ status }) => status !== 'published') }
}

export default function DiscoverPage() {
  useDocumentTitle('Découvrir')
  const { user } = useAuth()
  const userId = user?.id ?? null
  const { hash, key } = useLocation()

  const [attempt, setAttempt] = useState(0)
  // `null` : pas encore lu. `failed` : lecture impossible.
  const [shared, setShared] = useState<Shared | 'failed' | null>(null)
  const [loadedMine, setLoadedMine] = useState<Mine | null>(null)
  const mine = loadedMine?.userId === userId ? loadedMine : null

  useEffect(() => {
    let ignore = false
    loadShared()
      .then((data) => {
        if (!ignore) setShared(data)
      })
      .catch((error) => {
        console.error(error)
        if (!ignore) setShared('failed')
      })
    return () => {
      ignore = true
    }
  }, [attempt])

  useEffect(() => {
    if (!userId) return
    let ignore = false
    void loadMine(userId).then((data) => {
      if (!ignore) setLoadedMine(data)
    })
    return () => {
      ignore = true
    }
  }, [userId, attempt])

  const view = useMemo(() => (shared && shared !== 'failed' ? discover(shared.recipes) : null), [shared])

  // « Mes relations » du menu : y descendre une fois tout affiché, sinon la page bougerait encore.
  const isReady = shared !== null && mine !== null
  useEffect(() => {
    if (isReady && hash === '#relations') document.getElementById('relations')?.scrollIntoView()
  }, [isReady, hash, key])

  const authors = (view?.authors ?? []).flatMap((author) => {
    const profile = shared && shared !== 'failed' ? shared.profiles.get(author.id) : undefined
    return profile ? [{ author, profile }] : []
  })

  return (
    <div className="space-y-10">
      <div className="pop-hero">
        <p className="pop-eyebrow">Recettes et auteurs</p>
        <h1 className="pop-title">Découvrir</h1>
        <p className="mt-4 max-w-2xl text-lg leading-8 text-cacao">
          Les recettes partagées par les autres carnets, et les personnes qui les écrivent.
        </p>
      </div>

      {shared === null && <RecipeCardGridSkeleton count={3} />}

      {shared === 'failed' && (
        <Alert tone="error">
          <p className="font-bold">Les recettes partagées n’ont pas pu être chargées.</p>
          <button
            type="button"
            className="pop-btn pop-btn-secondary mt-3"
            onClick={() => {
              setShared(null)
              setAttempt((current) => current + 1)
            }}
          >
            Réessayer
          </button>
        </Alert>
      )}

      {shared && shared !== 'failed' && view && view.latest.length > 0 && (
        <section>
          <SectionHeader
            className="mb-6"
            eyebrow="À cuisiner"
            title="Dernières recettes partagées"
            action={
              <Link to="/recipes" className="pop-btn pop-btn-secondary">
                Voir toutes les recettes
              </Link>
            }
          />
          <div className="grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
            {view.latest.map((recipe) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                rating={shared.ratings.get(recipe.id) ?? { average: 0, count: 0 }}
                author={recipe.userId ? shared.profiles.get(recipe.userId) : undefined}
              />
            ))}
          </div>
        </section>
      )}

      {authors.length > 0 && (
        <section>
          <SectionHeader
            className="mb-6"
            eyebrow="En cuisine"
            title="Les auteurs"
            subtitle="Les personnes qui ont partagé au moins une recette avec tout le monde."
          />
          <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {authors.map(({ author, profile }) => (
              <AuthorCard key={author.id} author={author} profile={profile} />
            ))}
          </ul>
        </section>
      )}

      {view?.isThin && (
        <section className="pop-card flex flex-col gap-5 p-5 md:flex-row md:items-center md:justify-between md:p-6">
          <div>
            <h2 className="text-2xl text-espresso">Et chez vous, on mange quoi&nbsp;?</h2>
            <p className="mt-2 max-w-xl leading-7 text-cacao">
              {view.total === 0
                ? 'Aucune recette n’est encore partagée : la vôtre serait la première ici.'
                : 'Peu de personnes partagent leurs recettes pour l’instant. Ajoutez la vôtre à cette page.'}{' '}
              Vos autres recettes restent privées.
            </p>
          </div>
          <Link
            to={mine?.canShareOne ? '/my-recipes' : '/add-recipe'}
            className="pop-btn pop-btn-primary shrink-0"
          >
            Partager une de mes recettes
          </Link>
        </section>
      )}

      {mine && !mine.relations && (
        <Alert tone="error">
          <p className="font-bold">Vos relations n’ont pas pu être chargées. Rechargez la page pour réessayer.</p>
        </Alert>
      )}
      {mine?.relations && Object.values(mine.relations).some((profiles) => profiles.length > 0) && (
        <RelationsSection key={mine.userId} relations={mine.relations} />
      )}
    </div>
  )
}
