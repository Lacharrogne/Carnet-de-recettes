import { Link, NavLink } from 'react-router-dom'

import { useAuth } from '../../context/useAuth'
import { PlusIcon } from '../ui/NavDrawer'
import { useEntitlement } from '../../lib/useEntitlement'

type Tab = {
  to: string
  emoji: string
  label: string
  end?: boolean
  premium?: boolean
}

/** Petit cadenas d'angle sur une entrée premium verrouillée. */
function LockDot() {
  return (
    <span
      aria-hidden="true"
      className="absolute -right-1.5 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-espresso text-[0.55rem] text-white shadow-soft"
    >
      🔒
    </span>
  )
}

function tabClass({ isActive }: { isActive: boolean }) {
  return `pop-tab ${isActive ? 'is-active' : ''}`
}

// Barre d'onglets fixe, mobile uniquement : l'accès rapide "vraie app".
export default function BottomNav() {
  const { user } = useAuth()
  const { hasAccess } = useEntitlement()
  const locked = !hasAccess

  const leftTabs: Tab[] = [
    { to: '/', emoji: '🏠', label: 'Accueil', end: true },
    { to: '/recipes', emoji: '📖', label: 'Recettes' },
  ]

  const rightTabs: Tab[] = [
    { to: '/shopping-list', emoji: '🛒', label: 'Courses', premium: true },
    { to: user ? '/profile' : '/auth', emoji: '👤', label: 'Profil' },
  ]

  return (
    <nav className="pop-tabbar lg:hidden" aria-label="Accès rapide">
      <div className="pop-tabbar-row">
        {leftTabs.map((tab) => (
          <NavLink key={tab.to} to={tab.to} end={tab.end} className={tabClass}>
            <span className="pop-tab-icon">
              {tab.emoji}
              {locked && tab.premium && <LockDot />}
            </span>
            <span>{tab.label}</span>
          </NavLink>
        ))}

        <Link
          to="/add-recipe"
          className="pop-tab"
          aria-label="Ajouter une recette"
        >
          <span className="pop-tab-add relative">
            <PlusIcon className="h-6 w-6" />
            {locked && <LockDot />}
          </span>
          <span>Ajouter</span>
        </Link>

        {rightTabs.map((tab) => (
          <NavLink key={tab.to} to={tab.to} className={tabClass}>
            <span className="pop-tab-icon">
              {tab.emoji}
              {locked && tab.premium && <LockDot />}
            </span>
            <span>{tab.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
