import {
  BookOpen,
  CalendarDays,
  Heart,
  Lightbulb,
  Refrigerator,
  ShoppingCart,
} from 'lucide-react'

import { VITRINE_PRICING_URL } from '../../config/site'
import Button from '../ui/Button'
import IconTile, { type IconTileTone } from '../ui/IconTile'
import SectionHeader from '../ui/SectionHeader'

type Benefit = {
  icon: typeof BookOpen
  tone: IconTileTone
  title: string
  description: string
}

const BENEFITS: Benefit[] = [
  {
    icon: BookOpen,
    tone: 'terracotta',
    title: 'Toutes vos recettes au même endroit',
    description:
      'Ajoutez les plats de la maison et retrouvez-les par nom, ingrédient ou catégorie, même sans réseau dans la cuisine.',
  },
  {
    icon: ShoppingCart,
    tone: 'sage',
    title: 'La liste de courses faite pour vous',
    description:
      'Les ingrédients des recettes prévues vont dans la liste, rangés par rayon.',
  },
  {
    icon: CalendarDays,
    tone: 'honey',
    title: 'Le planning de la semaine',
    description:
      'Placez vos repas sur les jours de la semaine. Le soir, vous savez déjà quoi préparer.',
  },
  {
    icon: Refrigerator,
    tone: 'sage',
    title: 'Cuisinez avec ce que vous avez déjà',
    description:
      'Indiquez ce qu’il reste dans le frigo, le carnet vous montre les recettes que vous pouvez faire.',
  },
  {
    icon: Heart,
    tone: 'terracotta',
    title: 'Vos favoris',
    description:
      'Les recettes que la famille réclame, marquées d’un cœur et regroupées sur une page.',
  },
  {
    icon: Lightbulb,
    tone: 'honey',
    title: 'Une idée au hasard',
    description:
      'Pour les soirs où personne n’a d’idée, le carnet tire une recette au hasard parmi les vôtres.',
  },
]

const STEPS = [
  {
    number: '1',
    title: 'Créez votre carnet',
    description: 'Un email et un mot de passe, puis ajoutez vos premières recettes.',
  },
  {
    number: '2',
    title: 'Planifiez & faites vos courses',
    description: 'Choisissez les repas de la semaine, la liste de courses suit.',
  },
  {
    number: '3',
    title: 'Cuisinez',
    description: 'Les étapes s’affichent une par une, avec les portions ajustées au nombre de personnes.',
  },
]

// Bloc « proposition de valeur » réservé au visiteur déconnecté :
// bénéfices concrets, fonctionnement en 3 étapes, puis appel à l'inscription.
export default function LandingValue() {
  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Bénéfices */}
      <div className="rounded-[2rem] bg-card p-5 shadow-card ring-1 ring-bark sm:rounded-[2.5rem] sm:p-8 md:p-10">
        <SectionHeader
          className="mb-7 sm:mb-9"
          eyebrowClassName="text-terracotta-deep"
          eyebrow="Pourquoi Carnet de recettes"
          title="Tout ce qu’il faut pour la cuisine de tous les jours"
          subtitle="Les recettes, le planning et les courses, au même endroit."
        />

        <div className="grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map((benefit) => {
            const Icon = benefit.icon

            return (
              <div
                key={benefit.title}
                className="flex flex-col gap-3 rounded-card bg-paper p-5 ring-1 ring-bark transition duration-300 hover:-translate-y-1 hover:shadow-card sm:p-6"
              >
                <IconTile tone={benefit.tone} size="md">
                  <Icon className="h-5 w-5 text-espresso" />
                </IconTile>

                <h3 className="font-display text-lg font-bold leading-snug text-espresso">
                  {benefit.title}
                </h3>

                <p className="text-sm leading-6 text-cacao/80">
                  {benefit.description}
                </p>
              </div>
            )
          })}
        </div>
      </div>

      {/* Comment ça marche */}
      <div className="rounded-[2rem] bg-card p-5 shadow-card ring-1 ring-bark sm:rounded-[2.5rem] sm:p-8 md:p-10">
        <SectionHeader
          className="mb-7 sm:mb-9"
          eyebrowClassName="text-sage-deep"
          eyebrow="En pratique"
          title="Comment ça marche"
        />

        <div className="grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-3">
          {STEPS.map((step) => (
            <div
              key={step.number}
              className="relative rounded-card bg-paper p-5 ring-1 ring-bark sm:p-6"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-terracotta font-display text-xl font-black text-espresso shadow-soft">
                {step.number}
              </span>

              <h3 className="mt-4 font-display text-lg font-bold text-espresso">
                {step.title}
              </h3>

              <p className="mt-2 text-sm leading-6 text-cacao/80">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Appel à l'inscription */}
      <div className="relative overflow-hidden rounded-[2rem] bg-espresso px-6 py-10 text-center shadow-lift sm:rounded-[2.5rem] sm:px-10 sm:py-14">
        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-bold text-cream-100">
            Gratuit · sans engagement
          </span>

          <h2 className="mx-auto mt-5 max-w-2xl font-display text-3xl font-black leading-tight text-white sm:text-4xl">
            Commencez votre carnet de cuisine aujourd’hui
          </h2>

          <p className="mx-auto mt-4 max-w-xl leading-7 text-cream-100/85">
            14 jours d’essai gratuit, sans carte bancaire. Vos recettes restent à
            vous, même si vous arrêtez.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button to="/auth" size="lg" className="w-full sm:w-auto">
              Créer mon carnet
            </Button>

            <Button
              to="/recipes"
              variant="ghost"
              size="lg"
              className="w-full text-cream-100 hover:bg-white/10 sm:w-auto"
            >
              Explorer les recettes
            </Button>
          </div>

          <a
            href={VITRINE_PRICING_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-block text-sm font-bold text-cream-100/80 underline-offset-4 transition hover:text-white hover:underline"
          >
            Voir le détail des offres →
          </a>
        </div>
      </div>
    </div>
  )
}
