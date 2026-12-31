import { useRecipeVisibility } from '../../context/useRecipeVisibility'
import type { RecipeVisibilityMode } from '../../lib/recipeVisibility'
import type { SocialProfile } from '../../services/social'
import Select from '../ui/Select'

type Props = {
  /** Amis de l'utilisateur (pour le choix « un ami précis »). */
  friends: SocialProfile[]
  /** 'card' : section réglage (profil). 'compact' : filtre en ligne (page Recettes). */
  variant?: 'card' | 'compact'
}

const MODE_OPTIONS: { id: RecipeVisibilityMode; label: string; emoji: string }[] =
  [
    { id: 'community', label: 'Communauté', emoji: '🌍' },
    { id: 'mine', label: 'Mes recettes', emoji: '📖' },
    { id: 'friends', label: 'Amis', emoji: '🧑‍🍳' },
  ]

function friendName(friend: SocialProfile): string {
  return friend.full_name || friend.username || 'Ami·e'
}

export default function RecipeVisibilitySelector({
  friends,
  variant = 'compact',
}: Props) {
  const { visibility, setVisibility } = useRecipeVisibility()

  // Le bouton « Amis » couvre les deux modes amis.
  const isFriendsGroup =
    visibility.mode === 'friends' || visibility.mode === 'friend'

  function selectMode(mode: RecipeVisibilityMode) {
    if (mode === 'friends') {
      // Par défaut : tous mes amis.
      if (!isFriendsGroup) {
        setVisibility({ mode: 'friends', friendId: null })
      }
      return
    }

    setVisibility({ mode, friendId: null })
  }

  function handleFriendChange(value: string) {
    if (value === '') {
      setVisibility({ mode: 'friends', friendId: null })
    } else {
      setVisibility({ mode: 'friend', friendId: value })
    }
  }

  const isActive = (id: RecipeVisibilityMode) =>
    id === 'friends' ? isFriendsGroup : visibility.mode === id

  const buttons = (
    <div
      role="radiogroup"
      aria-label="Recettes affichées"
      className={
        variant === 'card'
          ? 'grid gap-3 sm:grid-cols-3'
          : 'flex flex-wrap gap-2'
      }
    >
      {MODE_OPTIONS.map((option) => {
        const active = isActive(option.id)

        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => selectMode(option.id)}
            className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold transition ${
              active
                ? 'border-bark bg-terracotta text-espresso shadow-sm'
                : 'border-bark bg-white text-stone-700 hover:border-bark hover:bg-orange-50'
            }`}
          >
            <span aria-hidden="true">{option.emoji}</span>
            {option.label}
          </button>
        )
      })}
    </div>
  )

  const friendPicker = isFriendsGroup ? (
    <div className="mt-3">
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-orange-700">
        Quels amis&nbsp;?
      </label>
      <Select
        value={visibility.mode === 'friend' ? (visibility.friendId ?? '') : ''}
        onChange={(event) => handleFriendChange(event.target.value)}
        aria-label="Quels amis ?"
        wrapperClassName="sm:max-w-xs"
        className="text-sm"
      >
        <option value="">Tous mes amis</option>
        {friends.map((friend) => (
          <option key={friend.user_id} value={friend.user_id}>
            {friendName(friend)}
          </option>
        ))}
      </Select>

      {friends.length === 0 && (
        <p className="mt-2 text-xs font-semibold text-stone-500">
          Vous n’avez pas encore d’amis (abonnements mutuels). En attendant,
          «&nbsp;Tous mes amis&nbsp;» n’affichera que vos recettes.
        </p>
      )}
    </div>
  ) : null

  if (variant === 'card') {
    return (
      <section
        aria-labelledby="recipe-visibility-title"
        className="bg-white rounded-3xl shadow-sm p-5 md:p-6"
      >
        <div className="mb-5">
          <p className="pop-eyebrow">Recettes</p>
          <h2
            id="recipe-visibility-title"
            className="mt-1 text-stone-950 text-2xl"
          >
            Recettes affichées
          </h2>
          <p className="mt-2 text-stone-600">
            Choisissez ce que vous voyez dans «&nbsp;Toutes les recettes&nbsp;» : les
            recettes partagées avec tous, toutes les vôtres, ou celles de vos amis.
          </p>
        </div>

        {buttons}
        {friendPicker}
      </section>
    )
  }

  return (
    <div className="p-4 rounded-2xl border border-stone-200 bg-stone-50">
      <p className="mb-2 text-xs font-black uppercase tracking-wide text-orange-700">
        Recettes affichées
      </p>
      {buttons}
      {friendPicker}
    </div>
  )
}
