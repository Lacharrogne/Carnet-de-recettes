import { Link } from 'react-router-dom'

import type { SharingAuthor } from '../../lib/discover'
import type { SocialProfile } from '../../services/social'
import ProfileAvatar from './ProfileAvatar'

/** Une personne qui a partagé au moins une recette avec tout le monde. */
export default function AuthorCard({ author, profile }: { author: SharingAuthor; profile: SocialProfile }) {
  return (
    <li className="pop-card flex flex-col p-5">
      <div className="flex items-center gap-4">
        <ProfileAvatar profile={profile} />
        <div className="min-w-0">
          <h3 className="truncate text-lg text-espresso">{profile.username}</h3>
          <p className="text-sm font-bold text-cacao">
            {author.count} recette{author.count > 1 ? 's' : ''} partagée{author.count > 1 ? 's' : ''}
          </p>
        </div>
      </div>

      {profile.bio && <p className="mt-4 line-clamp-3 text-sm leading-6 text-cacao">{profile.bio}</p>}

      <p className="mt-4 text-sm leading-6 text-cacao">
        Dernière recette&nbsp;:{' '}
        <Link to={`/recipes/${author.latest.id}`} className="font-bold text-terracotta-deep underline">
          {author.latest.title}
        </Link>
      </p>

      <div className="mt-auto pt-5">
        <Link
          to={`/users/${author.id}`}
          aria-label={`Voir le profil de ${profile.username}`}
          className="pop-btn pop-btn-secondary w-full"
        >
          Voir le profil
        </Link>
      </div>
    </li>
  )
}
