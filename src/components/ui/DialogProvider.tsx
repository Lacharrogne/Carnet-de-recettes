import {
  useCallback,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import DialogShell from './DialogShell'
import {
  DialogContext,
  type AlertOptions,
  type ChooseOptions,
  type ConfirmOptions,
  type DialogApi,
  type PromptOptions,
} from '../../context/dialogContext'

type ActiveDialog =
  | {
      kind: 'confirm'
      options: ConfirmOptions
      resolve: (value: boolean) => void
    }
  | {
      kind: 'prompt'
      options: PromptOptions
      resolve: (value: string | null) => void
    }
  | {
      kind: 'choose'
      options: ChooseOptions
      resolve: (value: string | null) => void
    }
  | {
      kind: 'alert'
      options: AlertOptions
      resolve: () => void
    }

/**
 * Remplace les boîtes natives du navigateur (window.confirm / prompt / alert)
 * par de vraies fenêtres in-app, aux couleurs de Carnet de recettes.
 */
export default function DialogProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<ActiveDialog | null>(null)
  const [inputValue, setInputValue] = useState('')
  // Une fenêtre qui en suit une autre reprend le focus à zéro.
  const [opening, setOpening] = useState(0)
  const titleId = useId()
  const messageId = useId()

  const open = useCallback((dialog: ActiveDialog) => {
    setOpening((current) => current + 1)
    setActive(dialog)
  }, [])

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      open({ kind: 'confirm', options, resolve })
    })
  }, [open])

  const prompt = useCallback((options: PromptOptions) => {
    return new Promise<string | null>((resolve) => {
      setInputValue(options.defaultValue ?? '')
      open({ kind: 'prompt', options, resolve })
    })
  }, [open])

  const alert = useCallback((options: AlertOptions) => {
    return new Promise<void>((resolve) => {
      open({ kind: 'alert', options, resolve })
    })
  }, [open])

  const choose = useCallback((options: ChooseOptions) => {
    return new Promise<string | null>((resolve) => {
      open({ kind: 'choose', options, resolve })
    })
  }, [open])

  const api = useMemo<DialogApi>(
    () => ({ confirm, prompt, alert, choose }),
    [confirm, prompt, alert, choose],
  )

  const close = useCallback(
    (result: boolean | string | null) => {
      if (!active) return

      if (active.kind === 'confirm') {
        active.resolve(result === true)
      } else if (active.kind === 'prompt' || active.kind === 'choose') {
        active.resolve(typeof result === 'string' ? result : null)
      } else {
        active.resolve()
      }

      setActive(null)
    },
    [active],
  )

  const cancel = useCallback(() => {
    close(active?.kind === 'prompt' ? null : false)
  }, [active, close])

  const validate = useCallback(() => {
    close(active?.kind === 'prompt' ? inputValue.trim() : true)
  }, [active, close, inputValue])

  const isDanger =
    active?.kind === 'confirm' && active.options.tone === 'danger'

  const confirmClass = isDanger
    ? 'bg-rose-600 text-white shadow-lg hover:bg-rose-500'
    : 'bg-terracotta text-espresso shadow-lg hover:bg-orange-400'

  return (
    <DialogContext.Provider value={api}>
      {children}

      {active && (
        <DialogShell
          key={opening}
          onClose={cancel}
          titleId={active.options.title ? titleId : messageId}
          descriptionId={active.options.title ? messageId : undefined}
          className="fixed inset-0 z-[120] flex items-end justify-center p-4 sm:items-center"
          backdropClassName="bg-stone-900/40"
          panelClassName="relative w-full max-w-md rounded-3xl border-bark bg-cream-50 p-6 text-left shadow-lg"
        >
            {active.options.title && (
              <h2 id={titleId} className="text-xl text-stone-950">
                {active.options.title}
              </h2>
            )}

            <p id={messageId} className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-stone-600">
              {active.options.message}
            </p>

            {active.kind === 'prompt' && (
              <input
                data-dialog-focus
                aria-labelledby={messageId}
                type="text"
                value={inputValue}
                placeholder={active.options.placeholder}
                onChange={(event) => setInputValue(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    validate()
                  }
                }}
                className="pop-field mt-4"
              />
            )}

            {active.kind === 'choose' ? (
              <div className="mt-6 flex flex-col gap-2">
                {active.options.choices.map((choice, index) => (
                  <button
                    key={choice.value}
                    type="button"
                    onClick={() => close(choice.value)}
                    className={`pop-btn ${index === 0 ? 'pop-btn-primary' : 'pop-btn-secondary'}`}
                  >
                    {choice.label}
                  </button>
                ))}
                <button type="button" data-dialog-focus onClick={cancel} className="pop-btn pop-btn-secondary">
                  Annuler
                </button>
              </div>
            ) : (
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              {active.kind !== 'alert' && (
                <button
                  type="button"
                  data-dialog-focus={active.kind === 'confirm' ? true : undefined}
                  onClick={cancel}
                  className="pop-btn pop-btn-secondary"
                >
                  {active.options.cancelLabel ?? 'Annuler'}
                </button>
              )}

              <button
                type="button"
                onClick={validate}
                className={`rounded-full px-5 py-2.5 text-sm font-black transition hover:-translate-y-0.5 ${
                  active.kind === 'alert'
                    ? 'bg-terracotta text-espresso shadow-lg hover:bg-orange-400'
                    : confirmClass
                }`}
              >
                {active.kind === 'alert'
                  ? active.options.confirmLabel ?? 'OK'
                  : active.options.confirmLabel ?? 'Confirmer'}
              </button>
            </div>
            )}
        </DialogShell>
      )}
    </DialogContext.Provider>
  )
}
