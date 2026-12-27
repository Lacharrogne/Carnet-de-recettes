import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import Alert from '../components/ui/Alert'
import { RowsSkeleton } from '../components/ui/Skeleton'
import {
  getFollowers,
  getFollowing,
  getFriends,
  type SocialProfile,
} from '../services/social'
import { getStoredUser } from '../lib/supabase'

type SocialTab = 'friends' | 'followers' | 'following'

function getProfileName(profile: SocialProfile) {
  return profile.username || profile.full_name || 'Utilisateur'
}

function getProfileInitial(profile: SocialProfile) {
  return getProfileName(profile).charAt(0).toUpperCase()
}

function ProfileCard({ profile }: { profile: SocialProfile }) {
  return (
    <Link
      to={`/users/${profile.user_id}`}
      className="group rounded-3xl bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
    >
      <div className="flex items-center gap-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-orange-500 text-xl font-black text-espresso shadow-sm">
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={getProfileName(profile)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span>{getProfileInitial(profile)}</span>
          )}
        </div>

        <div className="min-w-0">
          <h3 className="truncate text-lg text-stone-950">
            {getProfileName(profile)}
          </h3>

          <p className="mt-1 line-clamp-2 text-sm text-stone-600">
            {profile.bio || 'Aucune bio pour le moment.'}
          </p>
        </div>
      </div>

      <p className="mt-4 text-sm font-black text-orange-700">
        Voir le profil →
      </p>
    </Link>
  )
}

export default function SocialPage() {
  const [activeTab, setActiveTab] = useState<SocialTab>('friends')
  const [friends, setFriends] = useState<SocialProfile[]>([])
  const [followers, setFollowers] = useState<SocialProfile[]>([])
  const [following, setFollowing] = useState<SocialProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let ignore = false

    async function loadSocialData() {
      try {
        setLoading(true)
        setErrorMessage('')

        const { data, error } = await getStoredUser()

        if (error) {
          throw error
        }

        if (!data.user) {
          setErrorMessage('Connectez-vous pour voir vos relations.')
          return
        }

        const [friendsData, followersData, followingData] = await Promise.all([
          getFriends(data.user.id),
          getFollowers(data.user.id),
          getFollowing(data.user.id),
        ])

        if (!ignore) {
          setFriends(friendsData)
          setFollowers(followersData)
          setFollowing(followingData)
        }
      } catch (error) {
        console.error(error)

        if (!ignore) {
          setErrorMessage('Impossible de charger vos relations.')
        }
      } finally {
        if (!ignore) {
          setLoading(false)
        }
      }
    }

    loadSocialData()

    return () => {
      ignore = true
    }
  }, [])

  const displayedProfiles = useMemo(() => {
    if (activeTab === 'friends') return friends
    if (activeTab === 'followers') return followers
    return following
  }, [activeTab, friends, followers, following])

  const emptyMessage = useMemo(() => {
    if (activeTab === 'friends') {
      return 'Vous n’avez pas encore d’ami. Une amitié apparaît quand deux utilisateurs se suivent mutuellement.'
    }

    if (activeTab === 'followers') {
      return 'Personne ne suit encore votre carnet.'
    }

    return 'Vous ne suivez encore aucun carnet.'
  }, [activeTab])

  return (
    <section className="space-y-10">
      <div className="pop-hero">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="pop-eyebrow">Réseau</p>

            <h1 className="pop-title">
              Mes relations
            </h1>

            <p className="mt-4 max-w-2xl text-lg leading-8 text-stone-600">
              Retrouvez vos amis, les personnes qui suivent votre carnet et les
              carnets que vous suivez.
            </p>
          </div>

          <Link
            to="/profile"
            className="pop-btn pop-btn-secondary"
          >
            Retour au profil
          </Link>
        </div>
      </div>

      {errorMessage && (
        <Alert tone="error">
          <p className="font-bold">{errorMessage}</p>
        </Alert>
      )}

      <div className="grid grid-cols-3 gap-2 md:gap-4">
        <button
          type="button"
          aria-pressed={activeTab === 'friends'}
          onClick={() => setActiveTab('friends')}
          className={`pop-choice min-w-0 p-2.5 text-left [overflow-wrap:anywhere] sm:p-3 md:p-5 ${activeTab === 'friends' ? 'is-active' : ''}`}
        >
          <p className="text-sm font-bold">Amis</p>
          <p className="mt-1 text-2xl font-black md:text-3xl">{friends.length}</p>
          <p className="mt-1 hidden text-sm font-medium sm:block">
            relation{friends.length > 1 ? 's' : ''} mutuelle
            {friends.length > 1 ? 's' : ''}
          </p>
        </button>

        <button
          type="button"
          aria-pressed={activeTab === 'followers'}
          onClick={() => setActiveTab('followers')}
          className={`pop-choice min-w-0 p-2.5 text-left [overflow-wrap:anywhere] sm:p-3 md:p-5 ${activeTab === 'followers' ? 'is-active' : ''}`}
        >
          <p className="text-sm font-bold">Abonnés</p>
          <p className="mt-1 text-2xl font-black md:text-3xl">{followers.length}</p>
          <p className="mt-1 hidden text-sm font-medium sm:block">
            personne{followers.length > 1 ? 's' : ''} suit
            {followers.length > 1 ? 'vent' : ''} votre carnet
          </p>
        </button>

        <button
          type="button"
          aria-pressed={activeTab === 'following'}
          onClick={() => setActiveTab('following')}
          className={`pop-choice min-w-0 p-2.5 text-left [overflow-wrap:anywhere] sm:p-3 md:p-5 ${activeTab === 'following' ? 'is-active' : ''}`}
        >
          <p className="text-sm font-bold opacity-80">Abonnements</p>
          <p className="mt-1 text-2xl font-black md:text-3xl">{following.length}</p>
          <p className="mt-1 hidden text-sm font-medium sm:block">
            carnet{following.length > 1 ? 's' : ''} suivi
            {following.length > 1 ? 's' : ''}
          </p>
        </button>
      </div>

      <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
        <div className="mb-8">
          <p className="pop-eyebrow">
            {activeTab === 'friends'
              ? 'Amis'
              : activeTab === 'followers'
                ? 'Abonnés'
                : 'Abonnements'}
          </p>

          <h2 className="text-stone-950 text-2xl">
            {activeTab === 'friends'
              ? 'Vos amis'
              : activeTab === 'followers'
                ? 'Ils suivent votre carnet'
                : 'Les carnets que vous suivez'}
          </h2>
        </div>

        {loading ? (
          <RowsSkeleton rows={4} />
        ) : displayedProfiles.length === 0 ? (
          <div className="p-8 text-center rounded-2xl border border-stone-200 bg-stone-50">
            <p className="text-lg font-black text-stone-950">
              Rien à afficher pour le moment.
            </p>

            <p className="mt-2 text-stone-600">{emptyMessage}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {displayedProfiles.map((profile) => (
              <ProfileCard key={profile.user_id} profile={profile} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}