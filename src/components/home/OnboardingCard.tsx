import { BookOpenText, CalendarDays, ChefHat, Refrigerator, X } from 'lucide-react'
import { Link } from 'react-router-dom'

const DISCOVERIES = [
  {
    to: '/recipes',
    emoji: '📖',
    Icon: BookOpenText,
    title: 'Explorer le carnet',
    description: 'Parcourez les recettes déjà partagées pour vous inspirer.',
  },
  {
    to: '/planning',
    emoji: '📅',
    Icon: CalendarDays,
    title: 'Composer la semaine',
    description: 'Glissez des repas sur le planning, sans prise de tête.',
  },
  {
    to: '/frigo',
    emoji: '🥕',
    Icon: Refrigerator,
    title: 'Tester le mode frigo',
    description: 'Dites ce qu’il vous reste, on vous propose quoi cuisiner.',
  },
]

/**
 * Accueil du nouvel utilisateur : tant qu'il n'a pas créé sa première
 * recette, on l'oriente clairement (au lieu de le laisser devant un carnet
 * qui n'est pas encore le sien).
 */
export default function OnboardingCard({
  userName,
  onDismiss,
}: {
  userName: string
  onDismiss: () => void
}) {
  return (
    <section className="relative overflow-hidden rounded-[2rem] bg-honey px-6 py-8 text-espresso shadow-lift sm:rounded-[2.5rem] sm:px-10 sm:py-10">
      {/* Chloé guide les premiers pas */}
      <img
        src="/chloe-buste.svg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute right-12 top-6 h-28 w-auto select-none sm:right-16 sm:h-40"
      />

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Masquer le guide de démarrage"
        className="absolute right-4 top-4 z-10 rounded-full bg-white p-2 text-espresso shadow-sm transition hover:-translate-y-0.5"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="relative">
        <span className="inline-flex -rotate-2 items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-extrabold shadow-sm">
          <ChefHat className="h-4 w-4" />
          Premiers pas
        </span>

        <h2 className="mt-4 pr-32 font-display text-2xl font-bold leading-tight text-espresso sm:pr-52 sm:text-3xl">
          Bienvenue {userName} ! Créons votre première recette.
        </h2>

        <p className="mt-3 max-w-2xl pr-0 font-semibold leading-7 text-espresso sm:pr-52">
          Votre carnet est prêt. Ajoutez un premier plat de la maison — avec ses
          ingrédients et ses étapes — et tout le reste (courses, planning,
          favoris) se mettra en place autour.
        </p>

        <div className="mt-6">
          <Link
            to="/add-recipe"
            className="inline-flex items-center gap-2 rounded-full bg-terracotta px-6 py-3 font-display font-semibold text-espresso shadow-md transition hover:-translate-y-0.5 hover:shadow-card active:translate-y-0.5 active:shadow-none"
          >
            <ChefHat className="h-4 w-4" />
            Ajouter ma première recette
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {DISCOVERIES.map((item) => {
            const Icon = item.Icon

            return (
              <Link
                key={item.to}
                to={item.to}
                className="group flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-md transition hover:-translate-y-0.5 hover:shadow-card"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-terracotta shadow-sm">
                  <Icon className="h-5 w-5 text-espresso" />
                </span>

                <p className="font-display font-semibold text-espresso">{item.title}</p>
                <p className="text-sm leading-5 text-hazel">
                  {item.description}
                </p>
              </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}
