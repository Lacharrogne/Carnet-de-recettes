import type { ReactNode } from 'react'

// Classe de base partagée par tous les champs (input, select, textarea).
export const FIELD_CLASS =
  'w-full rounded-2xl bg-white px-4 py-3 text-cacao ring-2 ring-bark outline-none transition placeholder:text-hazel focus:bg-card focus:ring-2 focus:ring-bark focus:shadow-md'

type FieldShellProps = {
  htmlFor?: string
  label?: ReactNode
  hint?: ReactNode
  error?: ReactNode
  className?: string
  children: ReactNode
}

// Coquille commune : label au-dessus, champ, puis aide ou message d'erreur.
export default function FieldShell({
  htmlFor,
  label,
  hint,
  error,
  className = '',
  children,
}: FieldShellProps) {
  return (
    <div className={className}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="mb-1.5 block text-sm font-semibold text-hazel"
        >
          {label}
        </label>
      )}

      {children}

      {error ? (
        <p className="mt-1.5 text-sm font-semibold text-danger-deep">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-sm text-hazel">{hint}</p>
      ) : null}
    </div>
  )
}
