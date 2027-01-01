import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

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
  const inputRef = useRef<HTMLInputElement>(null)

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setActive({ kind: 'confirm', options, resolve })
    })
  }, [])

  const prompt = useCallback((options: PromptOptions) => {
    return new Promise<string | null>((resolve) => {
      setInputValue(options.defaultValue ?? '')
      setActive({ kind: 'prompt', options, resolve })
    })
  }, [])

  const alert = useCallback((options: AlertOptions) => {
    return new Promise<void>((resolve) => {
      setActive({ kind: 'alert', options, resolve })
    })
  }, [])

  const choose = useCallback((options: ChooseOptions) => {
    return new Promise<string | null>((resolve) => {
      setActive({ kind: 'choose', options, resolve })
    })
  }, [])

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

  useEffect(() => {
    if (!active) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        cancel()
      }
    }
    document.addEventListener('keydown', onKeyDown)

    if (active.kind === 'prompt') {
      const id = window.setTimeout(() => inputRef.current?.focus(), 40)
      return () => {
        document.removeEventListener('keydown', onKeyDown)
        window.clearTimeout(id)
      }
    }

    return () => document.removeEventListener('keydown', onKeyDown)
  }, [active, cancel])

  const isDanger =
    active?.kind === 'confirm' && active.options.tone === 'danger'

  const confirmClass = isDanger
    ? 'bg-rose-600 text-white shadow-lg hover:bg-rose-500'
    : 'bg-terracotta text-espresso shadow-lg hover:bg-orange-400'

  return (
    <DialogContext.Provider value={api}>
      {children}

      {active && (
        <div
          className="fixed inset-0 z-[120] flex items-end justify-center p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            aria-label="Fermer"
            onClick={cancel}
            className="absolute inset-0 bg-stone-900/40"
          />

          <div className="relative w-full max-w-md rounded-3xl border-bark bg-cream-50 p-6 text-left shadow-lg">
            {active.options.title && (
              <h2 className="text-xl text-stone-950">
                {active.options.title}
              </h2>
            )}

            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-stone-600">
              {active.options.message}
            </p>

            {active.kind === 'prompt' && (
              <input
                ref={inputRef}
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
                <button type="button" onClick={cancel} className="pop-btn pop-btn-secondary">
                  Annuler
                </button>
              </div>
            ) : (
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              {active.kind !== 'alert' && (
                <button
                  type="button"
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
          </div>
        </div>
      )}
    </DialogContext.Provider>
  )
}
