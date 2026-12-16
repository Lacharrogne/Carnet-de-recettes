import { burstFrom, usePlayfulSetting } from '../../lib/playful'

/**
 * Interrupteur « Animations ludiques » (activé par défaut). Le choix est
 * enregistré sur cet appareil ; « réduire les animations » du système les
 * coupe de toute façon.
 */
export default function PlayfulToggle() {
  const [setting, setSetting] = usePlayfulSetting()
  const enabled = setting === 'on'

  return (
    <section
      aria-labelledby="playful-toggle-title"
      className="rounded-[2rem] bg-white p-6 shadow-sm ring-1 ring-bark"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-bold text-terracotta-deep">Apparence</p>
          <h2
            id="playful-toggle-title"
            className="mt-1 font-display text-xl font-bold text-espresso"
          >
            Animations ludiques
          </h2>
          <p className="mt-1 text-sm text-cacao">
            Chloé qui sautille, petites explosions de fruits au clic… Coupées
            automatiquement si votre appareil demande moins d’animations.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-labelledby="playful-toggle-title"
          onClick={(event) => {
            const next = enabled ? 'off' : 'on'
            const button = event.currentTarget
            setSetting(next)
            if (next === 'on') burstFrom(button, ['🍓', '🍋', '🥕', '🧁'], 10)
          }}
          className={`relative mt-1 inline-flex h-8 w-14 shrink-0 items-center rounded-full border-2 border-espresso transition ${
            enabled ? 'bg-terracotta' : 'bg-white'
          }`}
        >
          <span
            aria-hidden="true"
            className={`inline-block h-5 w-5 rounded-full border-2 border-espresso bg-white transition-transform ${
              enabled ? 'translate-x-7' : 'translate-x-1'
            }`}
          />
        </button>
      </div>
    </section>
  )
}
