import { useState } from 'react'

import type { WeekNutrition } from '../../lib/chartData'
import { niceTicks } from '../../lib/chartData'
import ChartTooltip from './ChartTooltip'

/**
 * Calories estimées de chaque jour planifié (par personne). Le jour le plus
 * copieux est en Tomate avec sa valeur, les autres en Tomate pâle ; la
 * moyenne est une ligne pointillée nommée.
 */

const PLOT_HEIGHT = 130
const formatKcal = (kcal: number) => `${kcal.toLocaleString('fr-FR')} kcal`
const formatTick = (kcal: number) => (kcal >= 1000 ? `${(kcal / 1000).toLocaleString('fr-FR')}k` : String(kcal))

export default function DayKcalChart({ week }: { week: WeekNutrition }) {
  const [active, setActive] = useState<number | null>(null)
  const max = Math.max(...week.days.map((day) => day.kcal))
  if (!(max > 0)) return null

  const ticks = niceTicks(max, 3)
  const top = ticks[ticks.length - 1] || 1
  const hovered = active !== null ? week.days[active] : null
  const averageBottom = (week.average / top) * 100

  return (
    <div className="relative mt-4 flex gap-2" onPointerLeave={() => setActive(null)}>
      <div className="relative w-8 shrink-0 text-right text-[10px] font-bold tabular-nums text-stone-600" style={{ height: PLOT_HEIGHT }} aria-hidden="true">
        {ticks.map((tick) => (
          <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${(tick / top) * 100}%` }}>
            {formatTick(tick)}
          </span>
        ))}
      </div>

      <div className="relative min-w-0 flex-1">
        <div className="relative" style={{ height: PLOT_HEIGHT }}>
          {ticks.map((tick) => (
            <span key={tick} className="absolute inset-x-0 h-px bg-stone-200" style={{ bottom: `${(tick / top) * 100}%` }} aria-hidden="true" />
          ))}

          <ol className="absolute inset-0 grid grid-cols-7" aria-label="Calories estimées par jour">
            {week.days.map((day, index) => {
              const isPeak = index === week.peakIndex
              const height = day.kcal > 0 ? Math.max(3, (day.kcal / top) * 100) : 0
              return (
                <li
                  key={day.key}
                  className="relative flex items-end justify-center"
                  onPointerEnter={() => setActive(index)}
                  aria-label={`${day.name} : ${day.kcal > 0 ? formatKcal(day.kcal) : 'rien d’estimé'}`}
                >
                  {isPeak && (
                    <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] font-black text-stone-950" style={{ bottom: `calc(${height}% + 4px)` }}>
                      {day.kcal.toLocaleString('fr-FR')}
                    </span>
                  )}
                  <span
                    className={`block w-full max-w-6 rounded-t-[4px] transition-opacity hover:opacity-80 ${isPeak ? 'bg-terracotta' : 'bg-orange-200'}`}
                    style={{ height: `${height}%` }}
                  />
                </li>
              )
            })}
          </ol>

          {week.average > 0 && (
            <div className="pointer-events-none absolute inset-x-0" style={{ bottom: `${averageBottom}%` }} aria-hidden="true">
              <span className="block border-t-[1.5px] border-dashed border-stone-600" />
              <span className="absolute left-0 -translate-y-full rounded bg-white/90 px-1 text-[10px] font-black text-stone-600">
                Moyenne · {formatKcal(week.average)}
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-7 border-t border-stone-300 pt-1.5" aria-hidden="true">
          {week.days.map((day, index) => (
            <span key={day.key} className={`text-center text-xs ${index === week.peakIndex ? 'font-black text-stone-950' : 'font-bold text-stone-600'}`}>
              {day.label}
            </span>
          ))}
        </div>

        {hovered && active !== null && (
          <ChartTooltip x={((active + 0.5) / 7) * 100} y={Math.max(8, 100 - (hovered.kcal / top) * 100) * (PLOT_HEIGHT / (PLOT_HEIGHT + 24))}>
            <p className="text-sm font-black text-stone-950">{hovered.kcal > 0 ? formatKcal(hovered.kcal) : 'Rien d’estimé'}</p>
            <p className="first-letter:uppercase">
              {hovered.name} · {hovered.meals} repas
            </p>
          </ChartTooltip>
        )}
      </div>
    </div>
  )
}
