import { MAX_TABLE } from '../../lib/tableSize'
import { PopSlider } from '../ui/PopSlider'

/** Combien de personnes mangent : règle les quantités de la liste de courses. */
export default function TableSizeCard({
  value,
  onChange,
}: {
  value: number | null
  onChange: (value: number | null) => void
}) {
  return (
    <div className="mt-4 rounded-2xl border border-stone-200 bg-white p-5">
      <PopSlider
        label="À table"
        value={value}
        min={1}
        max={MAX_TABLE}
        step={1}
        ticks
        restingValue={4}
        emptyLabel="Comme la recette"
        format={(size) => `${size} pers.`}
        onChange={onChange}
        hint={
          value === null
            ? 'Réglez le nombre de personnes : la liste de courses suivra.'
            : 'La liste de courses est calculée pour ce nombre, à chaque repas prévu. Un gâteau reste entier.'
        }
      />
      {value !== null && (
        <button type="button" onClick={() => onChange(null)} className="pop-btn pop-btn-secondary pop-btn-sm mt-3">
          Suivre le nombre de chaque recette
        </button>
      )}
    </div>
  )
}
