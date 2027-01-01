import { useState } from 'react'
import { Link } from 'react-router-dom'

import type { Relations } from '../../services/social'
import SectionHeader from '../ui/SectionHeader'
import ProfileAvatar from './ProfileAvatar'

const TABS: { key: keyof Relations; label: string; title: string; empty: string }[] = [
  {
    key: 'friends',
    label: 'Amis',
    title: 'Vos amis',
    empty: 'Vous n’avez pas encore d’ami. Deux personnes deviennent amies quand elles suivent le carnet l’une de l’autre.',
  },
  {
    key: 'followers',
    label: 'Abonnés',
    title: 'Ils suivent votre carnet',
    empty: 'Personne ne suit encore votre carnet.',
  },
  {
    key: 'following',
    label: 'Abonnements',
    title: 'Les carnets que vous suivez',
    empty: 'Vous ne suivez encore aucun carnet.',
  },
]

/**
 * Amis, abonnés et abonnements de la personne connectée, qui est seule à les voir ici.
 * À ne pas afficher quand les trois listes sont vides.
 */
export default function RelationsSection({ relations }: { relations: Relations }) {
  const [activeKey, setActiveKey] = useState(() => TABS.find(({ key }) => relations[key].length > 0)?.key ?? 'friends')
  const active = TABS.find(({ key }) => key === activeKey) ?? TABS[0]
  const profiles = relations[active.key]

  return (
    <section id="relations" className="scroll-mt-28">
      <SectionHeader
        className="mb-6"
        eyebrow="Visible par vous seul"
        title="Mes relations"
        subtitle="Vos amis, les personnes qui suivent votre carnet et les carnets que vous suivez."
      />

      <div className="grid grid-cols-3 gap-2 md:gap-4">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === active.key}
            onClick={() => setActiveKey(key)}
            className={`pop-choice min-w-0 p-2.5 text-left [overflow-wrap:anywhere] sm:p-3 md:p-5 ${key === active.key ? 'is-active' : ''}`}
          >
            <span className="block text-xs font-bold sm:text-sm">{label}</span>
            <span className="mt-1 block text-2xl font-black md:text-3xl">{relations[key].length}</span>
          </button>
        ))}
      </div>

      <h3 className="mt-6 text-xl text-espresso">{active.title}</h3>
      {profiles.length === 0 ? (
        <p className="mt-3 text-cacao">{active.empty}</p>
      ) : (
        <ul className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {profiles.map((profile) => (
            <li key={profile.user_id}>
              <Link to={`/users/${profile.user_id}`} className="pop-card flex h-full items-center gap-4 p-5">
                <ProfileAvatar profile={profile} />
                <span className="min-w-0">
                  <span className="block truncate text-lg font-black text-espresso">{profile.username}</span>
                  {profile.bio && <span className="mt-1 line-clamp-2 text-sm text-cacao">{profile.bio}</span>}
                  <span className="mt-1 block text-sm font-black text-terracotta-deep">Voir le profil →</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
