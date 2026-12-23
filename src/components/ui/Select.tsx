import { useId, type ReactNode, type SelectHTMLAttributes } from 'react'

import FieldShell, { FIELD_CLASS } from './FieldShell'

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label?: ReactNode
  hint?: ReactNode
  error?: ReactNode
  wrapperClassName?: string
}

export default function Select({
  label,
  hint,
  error,
  wrapperClassName = '',
  className = '',
  id,
  children,
  ...rest
}: SelectProps) {
  const generatedId = useId()
  const selectId = id ?? generatedId

  return (
    <FieldShell
      htmlFor={selectId}
      label={label}
      hint={hint}
      error={error}
      className={wrapperClassName}
    >
      <div className="relative">
        <select
          id={selectId}
          className={`${FIELD_CLASS} ${
            error ? 'ring-2 ring-danger' : ''
          } ${className}`}
          {...rest}
        >
          {children}
        </select>
      </div>
    </FieldShell>
  )
}
