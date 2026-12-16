import { Link } from 'react-router-dom'
import { ShoppingCart, UtensilsCrossed } from 'lucide-react'

import Button from '../ui/Button'
import IconTile from '../ui/IconTile'
import MagicRecipeButton from './MagicRecipeButton'
import type { Recipe } from '../../types/recipe'

type DashboardHeroProps = {
  userName: string
  todayMealLabel: string
  todayRecipe: Recipe | null
  shoppingCount: number
  onSurprise: () => void
  surpriseDisabled: boolean
}

function getGreeting() {
  const hour = new Date().getHours()

  if (hour < 6) return 'Bonne nuit'
  if (hour < 12) return 'Bonjour'
  if (hour < 18) return 'Bel après-midi'
  return 'Bonsoir'
}

export default function DashboardHero({
  userName,
  todayMealLabel,
  todayRecipe,
  shoppingCount,
  onSurprise,
  surpriseDisabled,
}: DashboardHeroProps) {
  return (
    <div className="relative overflow-hidden rounded-[2rem] bg-terracotta shadow-lift sm:rounded-[2.5rem]">

      <div className="relative grid grid-cols-1 gap-8 px-5 py-8 md:grid-cols-[1.05fr_0.95fr] md:gap-10 md:px-12 md:py-14">
        {/* Colonne gauche : accueil personnalisé */}
        <div className="flex flex-col justify-center">
          <p className="inline-flex -rotate-2 self-start rounded-full bg-honey px-3 py-1 text-xs font-extrabold uppercase tracking-[0.12em] text-espresso shadow-sm sm:text-sm">
            {getGreeting()}, {userName}
          </p>

          <h1 className="mt-4 font-display text-4xl font-bold leading-[1.05] text-espresso sm:text-5xl md:text-6xl">
            On mijote quoi aujourd’hui&nbsp;?
          </h1>

          <p className="mt-5 max-w-md text-base font-semibold leading-7 text-espresso sm:text-lg sm:leading-8">
            Ton carnet est prêt. Une envie, une idée&nbsp;? Tout est là, bien au
            chaud.
          </p>

          <div className="mt-7 grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:gap-4">
            <Button
              to="/add-recipe"
              variant="soft"
              size="lg"
              fullWidth
              className="sm:w-auto"
            >
              Ajouter une recette
            </Button>

            <Button
              to="/planning"
              variant="secondary"
              size="lg"
              fullWidth
              className="sm:w-auto"
            >
              Voir mon planning
            </Button>
          </div>
        </div>

        {/* Colonne droite : la carte « On cuisine quoi ? » */}
        <div className="relative pt-24 sm:pt-28 md:pt-24">
          {/* Chloé, en toque, se penche au-dessus de la carte du jour */}
          <img
            src="/chloe-buste.svg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute right-6 top-0 h-[8.5rem] w-auto select-none sm:right-10 sm:h-[10rem] md:h-[8.5rem]"
          />
          <div className="relative z-10 rounded-[2rem] bg-card p-5 shadow-card sm:rounded-[2.25rem] sm:p-6">
            <div className="mb-5 flex items-center gap-4 sm:mb-6 sm:gap-5">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-terracotta-deep sm:text-sm">
                  Aujourd’hui
                </p>
                <p className="font-display text-xl font-bold text-espresso sm:text-2xl">
                  On cuisine quoi&nbsp;?
                </p>
              </div>
            </div>

            <MagicRecipeButton onClick={onSurprise} disabled={surpriseDisabled} />

            <div className="mt-4 grid grid-cols-1 gap-3 sm:mt-5">
              {/* Repas du jour */}
              <Link
                to={todayRecipe ? `/recipes/${todayRecipe.id}` : '/planning'}
                className="group flex items-center gap-3 rounded-[1.4rem] bg-linen p-4 transition hover:-translate-y-0.5 hover:bg-white hover:shadow-soft"
              >
                <IconTile tone="terracotta" size="md">
                  <UtensilsCrossed className="h-5 w-5 text-terracotta-deep" />
                </IconTile>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-[0.1em] text-hazel">
                    {todayMealLabel}
                  </p>
                  <p className="truncate font-display text-lg font-bold text-espresso">
                    {todayRecipe ? todayRecipe.title : 'Rien de prévu'}
                  </p>
                </div>

                <span
                  aria-hidden="true"
                  className="text-hazel transition group-hover:translate-x-0.5 group-hover:text-terracotta-deep"
                >
                  →
                </span>
              </Link>

              {/* Liste de courses */}
              <Link
                to="/shopping-list"
                className="group flex items-center gap-3 rounded-[1.4rem] bg-linen p-4 transition hover:-translate-y-0.5 hover:bg-white hover:shadow-soft"
              >
                <IconTile tone="sage" size="md">
                  <ShoppingCart className="h-5 w-5 text-sage-deep" />
                </IconTile>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-[0.1em] text-hazel">
                    Courses
                  </p>
                  <p className="truncate font-display text-lg font-bold text-espresso">
                    {shoppingCount > 0
                      ? `${shoppingCount} article${shoppingCount > 1 ? 's' : ''} à acheter`
                      : 'Liste à jour'}
                  </p>
                </div>

                <span
                  aria-hidden="true"
                  className="text-hazel transition group-hover:translate-x-0.5 group-hover:text-terracotta-deep"
                >
                  →
                </span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
