import type { ReactNode } from 'react'

type ChipProps = {
  emoji?: string
  children: ReactNode
  className?: string
}

// Pastille « œil-de-bœuf » utilisée en tête de héros (ex : « 📖 Le carnet »).
export default function Chip({ emoji, children, className = '' }: ChipProps) {
  return (
    <div
      className={`pop-eyebrow flex w-fit items-center gap-2 ${className}`}
    >
      {emoji && <span>{emoji}</span>}
      <span>{children}</span>
    </div>
  )
}
