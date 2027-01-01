import { useEffect, useId, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'

import DialogShell from './DialogShell'

type ModalProps = {
  open: boolean
  onClose: () => void
  title?: ReactNode
  /** Nom lu par les lecteurs d'écran quand la fenêtre n'affiche pas de titre. */
  label?: string
  children: ReactNode
  // Largeur max du panneau (classe Tailwind), défaut max-w-lg.
  maxWidthClassName?: string
}

export default function Modal({
  open,
  onClose,
  title,
  label,
  children,
  maxWidthClassName = 'max-w-lg',
}: ModalProps) {
  const titleId = useId()
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!open) return

    const raf = requestAnimationFrame(() => setVisible(true))

    return () => {
      cancelAnimationFrame(raf)
      setVisible(false)
    }
  }, [open])

  if (!open) return null

  return (
    <DialogShell
      onClose={onClose}
      titleId={title ? titleId : undefined}
      label={label}
      className="fixed inset-0 z-[100] flex items-center justify-center px-4 py-5 sm:py-8"
      backdropClassName={`bg-espresso/40 transition-opacity duration-200 ${visible ? 'opacity-100' : 'opacity-0'}`}
      panelClassName={`relative z-10 max-h-[calc(100dvh-40px)] w-full overflow-y-auto rounded-2xl bg-card p-5 ring-bark transition duration-200 sm:p-6 shadow-lg ${maxWidthClassName} ${
        visible ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
      }`}
    >
        <div className="mb-4 flex items-start justify-between gap-4">
          {title ? (
            <h2 id={titleId} className="text-espresso text-2xl">
              {title}
            </h2>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="pop-icon-button"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {children}
    </DialogShell>
  )
}
