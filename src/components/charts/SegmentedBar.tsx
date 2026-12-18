import { useState, type ReactNode } from 'react'

import ChartTooltip from './ChartTooltip'

/**
 * Barre découpée : un bloc par part (séparés par un filet blanc), le
 * pourcentage écrit dans chaque bloc assez large, puis une légende chiffrée.
 * Utilisée pour les macronutriments et les catégories.
 */

export type Segment = {
  id: string
  label: string
  share: number
  color: string
  textColor: string
  /** Valeur affichée dans la légende (« 42 g », « 3 repas »…). */
  detail: string
  tooltip?: ReactNode
}

const MIN_SHARE_FOR_LABEL = 0.09
const percent = (share: number) => `${Math.round(share * 100)} %`

export default function SegmentedBar({ segments, label }: { segments: Segment[]; label: string }) {
  const [active, setActive] = useState<number | null>(null)
  if (segments.length === 0) return null

  const centers = segments.map(
    (item, index) => (segments.slice(0, index).reduce((sum, previous) => sum + previous.share, 0) + item.share / 2) * 100,
  )
  const hovered = active !== null ? segments[active] : null

  return (
    <div>
      <div className="relative" onPointerLeave={() => setActive(null)}>
        <div
          className="flex h-7 w-full gap-[2px] rounded-[6px] bg-white"
          role="img"
          aria-label={`${label} : ${segments.map((item) => `${item.label} ${percent(item.share)} (${item.detail})`).join(', ')}`}
        >
          {segments.map((item, index) => (
            <div
              key={item.id}
              onPointerEnter={() => setActive(index)}
              className="flex min-w-[4px] items-center overflow-hidden rounded-[4px] px-2 transition-opacity hover:opacity-85"
              style={{ flexGrow: item.share, flexBasis: 0, backgroundColor: item.color }}
            >
              {item.share >= MIN_SHARE_FOR_LABEL && (
                <span className="whitespace-nowrap text-xs font-black" style={{ color: item.textColor }}>
                  {percent(item.share)}
                </span>
              )}
            </div>
          ))}
        </div>

        {hovered && active !== null && (
          <ChartTooltip x={centers[active]} y={0}>
            <p className="text-sm font-black text-stone-950">{hovered.label}</p>
            <p>
              {hovered.detail} · {percent(hovered.share)}
            </p>
            {hovered.tooltip}
          </ChartTooltip>
        )}
      </div>

      <ul className="mt-3 grid grid-cols-1 gap-x-5 gap-y-1.5 sm:grid-cols-2">
        {segments.map((item) => (
          <li key={item.id} className="flex items-center gap-2 text-sm">
            <span className="h-3 w-3 shrink-0 rounded-[4px]" style={{ backgroundColor: item.color }} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate font-bold text-stone-900">{item.label}</span>
            <span className="shrink-0 font-semibold text-stone-600">
              {item.detail}
              {item.share < MIN_SHARE_FOR_LABEL ? ` · ${percent(item.share)}` : ''}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
