import { createContext } from 'react'

export type ToastTone = 'success' | 'error' | 'info'

export type ToastInput = {
  message: string
  tone?: ToastTone
  duration?: number
  /** Un geste proposé dans le message, « Annuler » par exemple. */
  action?: { label: string; onClick: () => void }
}

export type ToastContextValue = {
  showToast: (toast: ToastInput) => void
}

export const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
})
