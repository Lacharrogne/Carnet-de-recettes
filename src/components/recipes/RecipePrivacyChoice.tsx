import type { RecipeStatus } from '../../types/recipe'

type Props = {
  value: RecipeStatus
  onChange: (value: RecipeStatus) => void
}

const CHOICES: { value: RecipeStatus; emoji: string; label: string; help: string }[] = [
  { value: 'draft', emoji: '🔒', label: 'Privée', help: 'Vous seul la voyez.' },
  {
    value: 'published',
    emoji: '🌍',
    label: 'Partagée',
    help: 'Tout le monde peut la voir, même sans compte.',
  },
]

/** Qui peut voir la recette. Vrais boutons radio : le clavier et la voix marchent. */
export default function RecipePrivacyChoice({ value, onChange }: Props) {
  return (
    <fieldset className="pb-3">
      <legend className="mb-3 text-lg font-bold text-espresso">Qui peut voir cette recette ?</legend>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {CHOICES.map((choice) => (
          <label
            key={choice.value}
            className={`pop-choice flex cursor-pointer items-center gap-3 p-4 has-focus-visible:ring-4 has-focus-visible:ring-terracotta/40 ${value === choice.value ? 'is-active' : ''}`}
          >
            <input
              type="radio"
              name="recipe-privacy"
              value={choice.value}
              checked={value === choice.value}
              onChange={() => onChange(choice.value)}
              className="sr-only"
            />
            <span aria-hidden="true" className="text-2xl">
              {choice.emoji}
            </span>
            <span>
              <span className="block text-base">{choice.label}</span>
              <span className="block text-sm font-semibold">{choice.help}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
