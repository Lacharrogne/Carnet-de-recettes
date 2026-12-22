import { useState } from 'react'
import { canShorten, findStepTimer, type CookingTimer } from '../../lib/cookingTimers'
import { formatMinutes } from '../../lib/kitchenDuration'
import { LONG_RANGE_CURVE } from '../../lib/sliderValues'
import { formatTimerTime, type StepTimer } from '../../lib/stepTimers'
import type { CookingTimersControls } from '../../lib/useCookingTimers'
import { PopSlider } from '../ui/PopSlider'

function TimerCard({ timer, controls }: { timer: CookingTimer; controls: CookingTimersControls }) {
  const isDone = timer.remaining === 0
  const isRunning = timer.endsAt !== null
  const name = `minuteur ${timer.label}`
  const roundButton = `flex h-10 min-w-10 shrink-0 items-center justify-center rounded-full px-1.5 text-sm font-black transition disabled:cursor-not-allowed disabled:opacity-40 ${
    isDone ? 'bg-white text-espresso hover:bg-cream-50' : 'text-white ring-1 ring-white/40 hover:bg-white/10'
  }`

  return (
    <li className={`rounded-[1.25rem] px-4 py-3 shadow-sm ${isDone ? 'bg-honey text-espresso' : 'bg-espresso text-white'}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className={`truncate text-xs font-black ${isDone ? 'text-espresso' : 'text-orange-300'}`}>
            {timer.label}
            {timer.stepIndex !== null ? ` · étape ${timer.stepIndex + 1}` : ''}
          </p>

          <p
            className={`font-black leading-tight tabular-nums ${isDone ? 'text-lg' : 'text-2xl'}`}
            role={isDone ? 'alert' : undefined}
          >
            {isDone ? "C'est prêt !" : formatTimerTime(timer.remaining)}
          </p>
        </div>

        <div className="flex shrink-0 gap-1.5">
          {!isDone && (
            <button
              type="button"
              onClick={() => controls.adjust(timer.id, -60)}
              disabled={!canShorten(timer, 60)}
              aria-label={`Retirer une minute au ${name}`}
              title="Retirer une minute"
              className={roundButton}
            >
              −1
            </button>
          )}

          <button
            type="button"
            onClick={() => controls.adjust(timer.id, 60)}
            aria-label={`Ajouter une minute au ${name}`}
            title="Ajouter une minute"
            className={roundButton}
          >
            {isDone ? '+1 min' : '+1'}
          </button>

          {!isDone && (
            <button
              type="button"
              onClick={() => controls.toggle(timer.id)}
              aria-label={`${isRunning ? 'Mettre en pause' : 'Reprendre'} le ${name}`}
              title={isRunning ? 'Pause' : 'Reprendre'}
              className={roundButton}
            >
              <svg viewBox="0 0 16 16" className="h-4 w-4 fill-current" aria-hidden="true">
                {isRunning ? <path d="M3 2h4v12H3zM9 2h4v12H9z" /> : <path d="M4 2l10 6-10 6z" />}
              </svg>
            </button>
          )}

          <button
            type="button"
            onClick={() => controls.remove(timer.id)}
            aria-label={`Retirer le ${name}`}
            title="Retirer"
            className={roundButton}
          >
            ×
          </button>
        </div>
      </div>

      {!isDone && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/20" aria-hidden="true">
          <div
            className="h-full rounded-full bg-orange-500 transition-[width] duration-500 ease-linear"
            style={{ width: `${Math.min(100, (timer.remaining / timer.duration) * 100)}%` }}
          />
        </div>
      )}
    </li>
  )
}

/** Tous les minuteurs lancés, visibles quelle que soit l'étape affichée. */
export function CookingTimerList({ controls }: { controls: CookingTimersControls }) {
  if (controls.timers.length === 0) return null

  return (
    <ul className="mb-5 grid grid-cols-1 gap-3 sm:mb-8 sm:grid-cols-2 lg:grid-cols-3" aria-label="Minuteurs en cours">
      {controls.timers.map((timer) => (
        <TimerCard key={timer.id} timer={timer} controls={controls} />
      ))}
    </ul>
  )
}

/** Lancement : durées repérées dans l'étape, et un minuteur libre à régler. */
export function StepTimerLauncher({
  stepIndex,
  stepTimers,
  controls,
}: {
  stepIndex: number
  stepTimers: StepTimer[]
  controls: CookingTimersControls
}) {
  const [isFreeOpen, setIsFreeOpen] = useState(false)
  const [minutes, setMinutes] = useState(10)

  return (
    <div className="mt-6 rounded-[1.75rem] bg-cream-50 p-4 ring-1 ring-bark sm:mt-8 sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        {stepTimers.map((timer) => {
          const active = findStepTimer(controls.timers, stepIndex, timer.label)
          return (
            <button
              key={`${timer.label}-${timer.seconds}`}
              type="button"
              disabled={Boolean(active)}
              onClick={() => controls.start(timer.label, timer.seconds, stepIndex)}
              className={`rounded-full px-5 py-3 font-black text-espresso shadow-sm transition ${
                active ? 'bg-honey-soft tabular-nums' : 'bg-orange-500 hover:bg-orange-400'
              }`}
            >
              {active ? `⏱️ ${timer.label} : reste ${formatTimerTime(active.remaining)}` : `Lancer ${timer.label}`}
            </button>
          )
        })}

        <button
          type="button"
          aria-expanded={isFreeOpen}
          onClick={() => setIsFreeOpen((open) => !open)}
          className="rounded-full bg-card px-5 py-3 font-black text-orange-700 ring-1 ring-bark transition hover:bg-orange-50"
        >
          {stepTimers.length > 0 ? 'Autre minuteur' : 'Lancer un minuteur'}
        </button>
      </div>

      {isFreeOpen && (
        <div className="mt-4 max-w-md">
          <PopSlider
            label="Durée"
            value={minutes}
            min={1}
            max={180}
            step={1}
            curve={LONG_RANGE_CURVE}
            format={formatMinutes}
            onChange={setMinutes}
          />

          <button
            type="button"
            onClick={() => {
              controls.start(formatMinutes(minutes), minutes * 60, null)
              setIsFreeOpen(false)
            }}
            className="mt-3 w-full rounded-full bg-orange-500 px-5 py-3 font-black text-espresso shadow-sm transition hover:bg-orange-400"
          >
            Lancer {formatMinutes(minutes)}
          </button>
        </div>
      )}
    </div>
  )
}
