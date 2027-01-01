import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'

import { LOGO_SRC } from '../../data/brand'
import { useAuth } from '../../context/useAuth'
import { useEntitlement } from '../../lib/useEntitlement'
import { SUBSCRIPTION_HUB_URL } from '../../config/subscription'
import { VITRINE_URL } from '../../config/site'
import { RECIPE_CATEGORIES } from '../../data/recipeOptions'
import { authLinks, readReturnPath } from '../../lib/returnPath'
import { leaveAccount } from '../../lib/leaveAccount'
import { useToast } from '../../context/useToast'
import { getProfile, type UserProfile } from '../../services/profiles'
import NavDrawer, { MenuIcon, PlusIcon, SuiteIcon } from '../ui/NavDrawer'
import PopDropdown, { Chevron } from '../ui/PopDropdown'

type NavLinkItem = {
  label: string
  description: string
  to: string
  emoji: string
  /** Réservé à l'abonnement (affiche un cadenas une fois l'essai terminé). */
  premium?: boolean
}

const personalLinks: NavLinkItem[] = [
  {
    label: 'Mon profil',
    description: 'Avatar, pseudo et présentation',
    to: '/profile',
    emoji: '👤',
  },
  {
    label: 'Mes relations',
    description: 'Amis, abonnés et abonnements',
    to: '/social#relations',
    emoji: '👥',
  },
  {
    label: 'Mes recettes',
    description: 'Voir et modifier vos recettes',
    to: '/my-recipes',
    emoji: '📖',
    premium: true,
  },
  {
    label: 'Mes collections',
    description: 'Vos dossiers de recettes par thème',
    to: '/collections',
    emoji: '🗂️',
    premium: true,
  },
  {
    label: 'Favoris',
    description: 'Retrouver vos recettes préférées',
    to: '/favorites',
    emoji: '❤️',
    premium: true,
  },
]

const toolLinks: NavLinkItem[] = [
  {
    label: 'Mode frigo',
    description: 'Trouver une recette avec ce que vous avez',
    to: '/frigo',
    emoji: '🥕',
    premium: true,
  },
  {
    label: 'Liste de courses',
    description: 'Regrouper les ingrédients à acheter',
    to: '/shopping-list',
    emoji: '🛒',
    premium: true,
  },
  {
    label: 'Planning',
    description: 'Organiser les repas de la semaine',
    to: '/planning',
    emoji: '📅',
    premium: true,
  },
  {
    label: 'Boîte à idées',
    description: 'Proposer une amélioration pour le site',
    to: '/ideas',
    emoji: '💡',
  },
]

/** Une ligne de menu : pastille, nom et courte explication. */
function MenuRow({
  link,
  locked,
  onClick,
}: {
  link: NavLinkItem
  locked: boolean
  onClick?: () => void
}) {
  return (
    <NavLink
      to={link.to}
      onClick={onClick}
      className={({ isActive }) => `pop-menu-item ${isActive ? 'is-active' : ''}`}
    >
      <span className="pop-menu-icon">{link.emoji}</span>
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 truncate">
          {link.label}
          {locked && link.premium && (
            <span aria-hidden="true" className="text-xs">
              🔒
            </span>
          )}
        </span>
        <span className="pop-menu-hint">{link.description}</span>
      </span>
    </NavLink>
  )
}

export default function Header() {
  const navigate = useNavigate()
  const location = useLocation()
  // Après connexion, retour à la page où l'on était.
  const { signIn } = authLinks(
    location.pathname === '/auth' ? readReturnPath(location.search) : location.pathname + location.search,
  )
  const { user } = useAuth()
  const { hasAccess } = useEntitlement()
  const locked = !hasAccess

  const [menuOpen, setMenuOpen] = useState(false)

  const [profileState, setProfileState] = useState<{
    userId: string
    profile: UserProfile | null
  } | null>(null)

  const userId = user?.id ?? null

  const profile =
    userId && profileState?.userId === userId ? profileState.profile : null

  const isRecipesActive = location.pathname.startsWith('/recipes')

  const isToolsActive =
    location.pathname.startsWith('/tools') ||
    location.pathname.startsWith('/frigo') ||
    location.pathname.startsWith('/shopping-list') ||
    location.pathname.startsWith('/planning') ||
    location.pathname.startsWith('/ideas')

  useEffect(() => {
    let ignore = false

    if (!userId) {
      return () => {
        ignore = true
      }
    }

    getProfile(userId)
      .then((data) => {
        if (!ignore) {
          setProfileState({
            userId,
            profile: data,
          })
        }
      })
      .catch((error) => {
        console.error(error)
      })

    return () => {
      ignore = true
    }
  }, [userId])

  const displayedName =
    profile?.username || user?.email?.split('@')[0] || 'Profil'

  const displayedAvatarUrl = profile?.avatarUrl ?? ''
  const avatarLetter = displayedName.charAt(0).toUpperCase()

  const { showToast } = useToast()
  const closeMenu = useCallback(() => setMenuOpen(false), [])

  async function handleLogout() {
    if (!(await leaveAccount())) {
      showToast({ message: 'La déconnexion a besoin du réseau. Réessayez une fois connecté.', tone: 'error' })
      return
    }
    setProfileState(null)
    setMenuOpen(false)
    navigate('/')
  }

  const avatar = (
    <span className="pop-avatar">
      {displayedAvatarUrl ? (
        <img src={displayedAvatarUrl} alt="" />
      ) : (
        avatarLetter
      )}
    </span>
  )

  const brand = (
    <Link to="/" onClick={closeMenu} className="pop-brand">
      <img src={LOGO_SRC} alt="" className="pop-brand-logo" />
      <span className="min-w-0">
        <span className="pop-brand-name block">Carnet de recettes</span>
        <span className="pop-brand-tagline hidden sm:block">
          Cuisine maison et petits plats
        </span>
      </span>
    </Link>
  )

  const accountCard = user && (
    <div className="pop-menu-account">
      {avatar}
      <div className="min-w-0">
        <p className="truncate text-sm font-extrabold">{displayedName}</p>
        <p className="pop-menu-hint">{user.email}</p>
      </div>
    </div>
  )

  const accountActions = (
    <>
      <a href={SUBSCRIPTION_HUB_URL} onClick={closeMenu} className="pop-menu-item">
        <span className="pop-menu-icon">💎</span>
        <span className="min-w-0">
          <span className="block">Mon abonnement</span>
          <span className="pop-menu-hint">S’abonner ou gérer sur Les Carnets</span>
        </span>
      </a>
      <button type="button" onClick={handleLogout} className="pop-menu-item is-danger">
        <span className="pop-menu-icon">🚪</span>
        Déconnexion
      </button>
    </>
  )

  return (
    <header className="pop-header">
      <div className="pop-header-row">
        {brand}

        <nav className="pop-nav hidden lg:flex" aria-label="Navigation principale">
          <NavLink
            to="/"
            className={({ isActive }) => `pop-nav-item ${isActive ? 'is-active' : ''}`}
          >
            Accueil
          </NavLink>

          <PopDropdown
            width="28rem"
            trigger={(isOpen) => (
              <Link
                to="/recipes"
                aria-expanded={isOpen}
                className={`pop-nav-item ${isRecipesActive ? 'is-active' : ''} ${isOpen ? 'is-open' : ''}`}
              >
                Recettes
                <Chevron />
              </Link>
            )}
          >
            <p className="pop-menu-label">Parcourir par catégorie</p>
            <Link to="/recipes" className="pop-menu-overview mb-1">
              Toutes les recettes
              <span aria-hidden="true">→</span>
            </Link>
            <div className="grid grid-cols-2 gap-1">
              {RECIPE_CATEGORIES.map((category) => (
                <Link
                  key={category.value}
                  to={`/recipes?category=${encodeURIComponent(category.value)}`}
                  className="pop-menu-item"
                >
                  <span className="pop-menu-icon">{category.emoji}</span>
                  <span className="min-w-0 truncate">{category.label}</span>
                </Link>
              ))}
            </div>
          </PopDropdown>

          <PopDropdown
            trigger={(isOpen) => (
              <Link
                to="/tools"
                aria-expanded={isOpen}
                className={`pop-nav-item ${isToolsActive ? 'is-active' : ''} ${isOpen ? 'is-open' : ''}`}
              >
                Outils
                <Chevron />
              </Link>
            )}
          >
            <p className="pop-menu-label">Frigo, courses, planning et idées</p>
            <Link to="/tools" className="pop-menu-overview mb-1">
              Vue d’ensemble
              <span aria-hidden="true">→</span>
            </Link>
            <div className="grid grid-cols-1 gap-1">
              {toolLinks.map((link) => (
                <MenuRow key={link.to} link={link} locked={locked} />
              ))}
            </div>
          </PopDropdown>
        </nav>

        <div className="flex items-center gap-2">
          {user && (
            <Link to="/add-recipe" className="pop-btn pop-btn-primary hidden lg:inline-flex">
              <PlusIcon />
              Ajouter
            </Link>
          )}

          <a
            href={VITRINE_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="Découvrir toute la suite Les Carnets"
            aria-label="Les Carnets"
            className="pop-icon-button hidden lg:inline-flex xl:px-4"
          >
            <SuiteIcon />
            <span className="hidden xl:inline">Les Carnets</span>
          </a>

          {user ? (
            <div className="hidden lg:block">
              <PopDropdown
                align="right"
                trigger={(isOpen) => (
                  <button
                    type="button"
                    aria-label="Mon compte"
                    aria-expanded={isOpen}
                    className={`pop-icon-button pl-1.5 pr-3 ${isOpen ? 'is-open' : ''}`}
                  >
                    {avatar}
                    <Chevron />
                  </button>
                )}
              >
                {accountCard}
                <div className="mt-1 grid grid-cols-1 gap-1">
                  {personalLinks.map((link) => (
                    <MenuRow key={link.to} link={link} locked={locked} />
                  ))}
                  {accountActions}
                </div>
              </PopDropdown>
            </div>
          ) : (
            <Link to={signIn} className="pop-btn pop-btn-secondary hidden lg:inline-flex">
              Se connecter
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="pop-icon-button lg:hidden"
            aria-label="Ouvrir le menu"
            aria-expanded={menuOpen}
          >
            <MenuIcon />
          </button>
        </div>
      </div>

      {menuOpen && (
        <NavDrawer onClose={closeMenu} brand={brand}>
          <nav className="mt-4 grid grid-cols-1 gap-1" aria-label="Menu">
            <NavLink
              to="/"
              onClick={closeMenu}
              className={({ isActive }) => `pop-menu-item ${isActive ? 'is-active' : ''}`}
            >
              <span className="pop-menu-icon">🏠</span>
              Accueil
            </NavLink>
            <details open={isRecipesActive} className="[&>summary::-webkit-details-marker]:hidden">
              <summary className={`pop-menu-item ${isRecipesActive ? 'is-active' : ''}`}>
                <span className="pop-menu-icon">📖</span>
                <span className="flex-1">Recettes</span>
                <Chevron />
              </summary>
              <div className="mt-1 grid grid-cols-1 gap-1 pl-4">
                <Link to="/recipes" onClick={closeMenu} className="pop-menu-overview">
                  Toutes les recettes
                  <span aria-hidden="true">→</span>
                </Link>
                {RECIPE_CATEGORIES.map((category) => (
                  <Link
                    key={category.value}
                    to={`/recipes?category=${encodeURIComponent(category.value)}`}
                    onClick={closeMenu}
                    className="pop-menu-item"
                  >
                    <span className="pop-menu-icon">{category.emoji}</span>
                    {category.label}
                  </Link>
                ))}
              </div>
            </details>

            <p className="pop-menu-label mt-3">Outils</p>
            {toolLinks.map((link) => (
              <MenuRow key={link.to} link={link} locked={locked} onClick={closeMenu} />
            ))}

            <p className="pop-menu-label mt-3">Mon espace</p>
            {user ? (
              <>
                {personalLinks.map((link) => (
                  <MenuRow key={link.to} link={link} locked={locked} onClick={closeMenu} />
                ))}
                {accountActions}
              </>
            ) : (
              <Link to={signIn} onClick={closeMenu} className="pop-menu-item">
                <span className="pop-menu-icon">👤</span>
                Se connecter
              </Link>
            )}
          </nav>

          <a
            href={VITRINE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={closeMenu}
            className="pop-btn pop-btn-secondary mt-4 shrink-0"
          >
            <SuiteIcon />
            Les Carnets
          </a>
        </NavDrawer>
      )}
    </header>
  )
}
