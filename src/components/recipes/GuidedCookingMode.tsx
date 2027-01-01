import { displayUnits } from '../../lib/displayUnits'
import type { RefObject } from 'react'
import type { StepTimer } from '../../lib/stepTimers'
import type { CookingTimersControls } from '../../lib/useCookingTimers'
import type { Recipe } from '../../types/recipe'
import DialogShell from '../ui/DialogShell'
import { CookingTimerList, StepTimerLauncher } from './CookingTimers'

type GuidedCookingModeProps = {
  recipe: Recipe
  closeGuidedCooking: () => void
  guidedProgress: number
  selectedServings: number
  scaledIngredients: string[]
  preparedIngredients: number[]
  currentStepIngredientIndexes: number[]
  togglePrepared: (index: number) => void
  swipeStartRef: RefObject<{ x: number; y: number} | null>
  handleSwipeEnd: (x: number, y: number) => void
  currentStepIndex: number
  screenKeptAwake: boolean
  currentStep: string
  currentStepTimers: StepTimer[]
  timers: CookingTimersControls
  goToPreviousStep: () => void
  handleMarkCooked: () => void
  goToNextStep: () => void
}

/** Mode cuisine guidé : plein écran, une étape à la fois, minuteurs et ingrédients de l'étape. */
export function GuidedCookingMode({
  recipe,
  closeGuidedCooking,
  guidedProgress,
  selectedServings,
  scaledIngredients,
  preparedIngredients,
  currentStepIngredientIndexes,
  togglePrepared,
  swipeStartRef,
  handleSwipeEnd,
  currentStepIndex,
  screenKeptAwake,
  currentStep,
  currentStepTimers,
  timers,
  goToPreviousStep,
  handleMarkCooked,
  goToNextStep,
}: GuidedCookingModeProps) {
  return (
    <DialogShell
      onClose={closeGuidedCooking}
      titleId="guided-cooking-title"
      className="fixed inset-0 z-[100] overflow-y-auto bg-cream-50 px-4 py-4 print:hidden sm:px-5 sm:py-6"
      panelClassName="mx-auto flex min-h-full max-w-5xl flex-col"
    >
        <div className="mb-5 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-center sm:justify-between">
          <div id="guided-cooking-title" className="min-w-0">
            <p className="pop-eyebrow">
              Mode cuisson guidée
            </p>

            <h1 className="pop-title mt-2 line-clamp-2">
              {recipe.title}
            </h1>
          </div>

          <button
            type="button"
            onClick={closeGuidedCooking}
            className="pop-btn pop-btn-secondary w-full sm:w-auto"
          >
            Quitter
          </button>
        </div>

        <div className="mb-5 rounded-full bg-white p-2 shadow-sm ring-1 ring-bark sm:mb-8">
          <div
            className="h-3 rounded-full bg-orange-500 transition-all sm:h-4"
            style={{ width: `${guidedProgress}%` }}
          />
        </div>

        <CookingTimerList controls={timers} />

        <div className="grid grid-cols-1 flex-1 gap-5 lg:grid-cols-[0.8fr_1.2fr] lg:gap-8">
          <aside className="rounded-3xl bg-white p-5 sm:rounded-3xl sm:p-6 shadow-lg">
            <p className="font-black text-orange-600">Ingrédients</p>

            <p className="mt-1 text-sm font-semibold text-stone-500">
              Quantités pour {selectedServings} personne
              {selectedServings > 1 ? 's' : ''} · touchez un ingrédient
              quand il est prêt
            </p>

            <ul className="mt-5 max-h-[320px] space-y-3 overflow-y-auto pr-1 lg:max-h-none lg:overflow-visible">
              {scaledIngredients.map((ingredient, index) => {
                const isPrepared = preparedIngredients.includes(index)
                const isInStep = currentStepIngredientIndexes.includes(index)
                return (
                  <li key={`${ingredient}-${index}`}>
                    <button
                      type="button"
                      onClick={() => togglePrepared(index)}
                      aria-pressed={isPrepared}
                      className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-semibold transition sm:text-base ${
                        isInStep
                          ? 'bg-orange-50 text-stone-900 ring-2 ring-orange-400'
                          : 'bg-cream-50 text-stone-700'
                      } ${isPrepared ? 'opacity-50' : ''}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-xs font-black ${
                          isPrepared ? 'bg-green-600 text-white' : 'ring-1 ring-stone-300'
                        }`}
                      >
                        {isPrepared ? '✓' : ''}
                      </span>
                      <span className={`min-w-0 flex-1 ${isPrepared ? 'line-through' : ''}`}>
                        {displayUnits(ingredient)}
                      </span>
                      {isInStep && (
                        <span className="shrink-0 rounded-full bg-orange-500 px-2 py-0.5 text-xs font-black text-espresso">
                          Étape
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          </aside>

          <main
            className="flex flex-col justify-between rounded-3xl bg-white p-5 shadow-sm ring-1 ring-bark sm:p-8 md:rounded-3xl md:p-10"
            onTouchStart={(event) => {
              const touch = event.touches[0]
              swipeStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null
            }}
            onTouchEnd={(event) => {
              const touch = event.changedTouches[0]
              if (touch) handleSwipeEnd(touch.clientX, touch.clientY)
            }}
          >
            <div>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
                <span className="rounded-full bg-orange-100 px-4 py-2 text-sm font-black text-orange-700 sm:px-5">
                  Étape {currentStepIndex + 1} sur {recipe.steps.length}
                </span>

                <div className="flex items-center gap-2">
                  {screenKeptAwake && (
                    <span
                      title="L’écran reste allumé pendant la cuisine"
                      className="rounded-full bg-green-50 px-4 py-2 text-sm font-black text-green-700 ring-1 ring-green-100 sm:px-5"
                    >
                      🔆 Écran allumé
                    </span>
                  )}

                  <span className="rounded-full bg-cream-50 px-4 py-2 text-sm font-black text-stone-700 ring-1 ring-bark sm:px-5">
                    {guidedProgress}&nbsp;%
                  </span>
                </div>
              </div>

              {currentStepIngredientIndexes.length > 0 && (
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <span className="text-sm font-black text-orange-600">
                    Pour cette étape&nbsp;:
                  </span>
                  {currentStepIngredientIndexes.map((index) => (
                    <span
                      key={index}
                      className="rounded-full bg-orange-50 px-3 py-1 text-sm font-bold text-stone-800 ring-1 ring-orange-200"
                    >
                      {displayUnits(scaledIngredients[index] ?? '')}
                    </span>
                  ))}
                </div>
              )}

              <p className="text-2xl font-black leading-relaxed text-stone-950 sm:text-3xl md:text-5xl md:leading-relaxed">
                {displayUnits(currentStep)}
              </p>

              <p className="mt-3 text-xs font-semibold text-stone-500 sm:hidden">
                Glissez vers la gauche ou la droite pour changer d’étape.
              </p>

              <StepTimerLauncher
                stepIndex={currentStepIndex}
                stepTimers={currentStepTimers}
                controls={timers}
              />
            </div>

            <div className="mt-8 grid grid-cols-1 gap-3 sm:mt-10 sm:grid-cols-2">
              <button
                type="button"
                onClick={goToPreviousStep}
                disabled={currentStepIndex === 0}
                className="pop-btn pop-btn-secondary pop-btn-lg"
              >
                ← Précédent
              </button>

              {currentStepIndex === recipe.steps.length - 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    handleMarkCooked()
                    timers.restore([])
                    closeGuidedCooking()
                  }}
                  className="rounded-full bg-green-600 px-6 py-4 font-black text-white shadow-sm transition hover:bg-green-700"
                >
                  Terminer la recette
                </button>
              ) : (
                <button
                  type="button"
                  onClick={goToNextStep}
                  className="pop-btn pop-btn-primary pop-btn-lg"
                >
                  Suivant →
                </button>
              )}
            </div>
          </main>
        </div>
    </DialogShell>
  )
}
