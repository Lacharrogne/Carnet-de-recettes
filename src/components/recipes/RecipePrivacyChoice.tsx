import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import { getFriends } from '../../services/social'
import type { RecipeStatus } from '../../types/recipe'

type Props = {
  value: RecipeStatus
  onChange: (value: RecipeStatus) => void
}

const CHOICES: { value: RecipeStatus; emoji: string; label: string; help: string }[] = [
  { value: 'draft', emoji: '🔒', label: 'Privée', help: 'Vous seul la voyez.' },
  {
    value: 'friends',
    emoji: '👥',
    label: 'Amis',
    help: 'Les personnes que vous suivez et qui vous suivent.',
  },
  {
    value: 'published',
    emoji: '🌍',
    label: 'Partagée',
    help: 'Tout le monde peut la voir, même sans compte.',
  },
]

/** Qui peut voir la recette. Vrais boutons radio : le clavier et la voix marchent. */
export default function RecipePrivacyChoice({ value, onChange }: Props) {
  return (
    <fieldset className="pb-3">
      <legend className="mb-3 text-lg font-bold text-espresso">Qui peut voir cette recette ?</legend>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {CHOICES.map((choice) => (
          <label
            key={choice.value}
            className={`pop-choice flex cursor-pointer items-center gap-3 p-4 has-focus-visible:ring-4 has-focus-visible:ring-terracotta/40 ${value === choice.value ? 'is-active' : ''}`}
          >
            <input
              type="radio"
              name="recipe-privacy"
              value={choice.value}
              checked={value === choice.value}
              onChange={() => onChange(choice.value)}
              className="sr-only"
            />
            <span aria-hidden="true" className="text-2xl">
              {choice.emoji}
            </span>
            <span>
              <span className="block text-base">{choice.label}</span>
              <span className="block text-sm font-semibold">{choice.help}</span>
            </span>
          </label>
        ))}
      </div>

      {value === 'friends' && <FriendNames />}
    </fieldset>
  )
}

/** Qui pourra lire la recette : on nomme les amis, ou on dit qu'il n'y en a pas encore. */
function FriendNames() {
  const { user } = useAuth()
  const [names, setNames] = useState<string[] | null>(null)

  useEffect(() => {
    if (!user) return
    let ignore = false
    getFriends(user.id)
      .then((friends) => {
        if (!ignore) setNames(friends.map((friend) => friend.username || 'Sans pseudo'))
      })
      .catch((error) => console.error(error))
    return () => {
      ignore = true
    }
  }, [user])

  if (!names) return null

  const shown = names.slice(0, 5).join(', ')
  const others = names.length - 5
  return (
    <p className="mt-3 text-sm font-semibold leading-6 text-cacao">
      {names.length === 0 ? (
        <>
          Vous n’avez pas encore d’ami ici : pour l’instant, vous seul la verrez.{' '}
          <Link to="/social" className="font-bold text-terracotta-deep underline">
            Voir mes amis
          </Link>
        </>
      ) : (
        `Visible par ${shown}${others > 0 ? ` et ${others} autre${others > 1 ? 's' : ''}` : ''}.`
      )}
    </p>
  )
}
