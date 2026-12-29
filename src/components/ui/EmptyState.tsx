import type { ReactNode } from 'react'

import Mipop from '../Mipop'
import IconTile from './IconTile'
import type { IconTileTone } from './IconTile'

type EmptyStateProps = {
  /** Dans une tuile ; ignoré si un Mipop est donné. */
  emoji?: ReactNode
  /** Mipop affiché à la place de la tuile. */
  mipop?: { nom: string; pose: string }
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  tone?: IconTileTone
  className?: string
}

// État vide chaleureux : Mipop ou tuile + titre + texte qui guide + action.
export default function EmptyState({
  emoji,
  mipop,
  title,
  description,
  action,
  tone = 'terracotta',
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center px-6 py-10 text-center ring-bark sm:py-12 rounded-3xl shadow-sm bg-white ${className}`}
    >
      {mipop ? (
        <Mipop {...mipop} decoratif className="h-36 w-auto sm:h-48" />
      ) : (
        <IconTile tone={tone} size="lg" className="text-4xl">
          {emoji}
        </IconTile>
      )}

      <h2 className="mt-5 text-espresso text-xl">
        {title}
      </h2>

      {description && (
        <p className="mt-2 max-w-md leading-7 text-cacao/80">{description}</p>
      )}

      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
