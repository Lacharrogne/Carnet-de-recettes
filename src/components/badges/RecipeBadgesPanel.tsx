import {
  getRecipePublicationBadge,
  getRecipePublicationProgress,
  RECIPE_PUBLICATION_BADGES,
} from '../../data/recipeBadges'

type RecipeBadgesPanelProps = {
  recipeCount: number
}

type RecipeBadgePillProps = {
  recipeCount: number
}

export function RecipeBadgePill({ recipeCount }: RecipeBadgePillProps) {
  const badge = getRecipePublicationBadge(recipeCount)

  if (!badge) {
    return (
      <span className="inline-flex items-center gap-2 rounded-full bg-stone-100 px-4 py-2 text-sm font-black text-stone-600">
        🔒 Aucun badge
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-orange-100 px-4 py-2 text-sm font-black text-orange-700">
      <span>{badge.emoji}</span>
      <span>{badge.name}</span>
    </span>
  )
}

export default function RecipeBadgesPanel({
  recipeCount,
}: RecipeBadgesPanelProps) {
  const progress = getRecipePublicationProgress(recipeCount)
  const currentBadge = progress.currentBadge
  const nextBadge = progress.nextBadge

  return (
    <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="pop-eyebrow">
            Succès de cuisine
          </p>

          <h2 className="mt-2 text-stone-950 text-2xl">
            Badges de publication
          </h2>

          <p className="mt-2 max-w-2xl leading-7 text-stone-600">
            Plus vous publiez de recettes, plus vous débloquez de badges dans le
            carnet.
          </p>
        </div>

        <div className="px-5 py-4 text-center rounded-2xl border border-stone-200 bg-stone-50">
          <p className="text-3xl font-black text-orange-600">{recipeCount}</p>
          <p className="text-sm font-bold text-stone-600">
            recette{recipeCount > 1 ? 's' : ''} publiée
            {recipeCount > 1 ? 's' : ''}
          </p>
        </div>
      </div>

      <div className="p-5 rounded-2xl border border-stone-200 bg-stone-50">
        {currentBadge ? (
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl bg-orange-500 text-5xl shadow-sm">
              {currentBadge.emoji}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-black uppercase tracking-wide text-orange-600">
                Badge actuel
              </p>

              <h3 className="mt-1 text-stone-950 text-xl">
                {currentBadge.name}
              </h3>

              <p className="mt-2 leading-7 text-stone-600">
                {currentBadge.unlockedText}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl bg-stone-100 text-5xl shadow-sm">
              🔒
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-black uppercase tracking-wide text-orange-600">
                Aucun badge pour le moment
              </p>

              <h3 className="mt-1 text-stone-950 text-xl">
                Publiez votre première recette
              </h3>

              <p className="mt-2 leading-7 text-stone-600">
                Le premier badge est débloqué dès la première recette publiée.
              </p>
            </div>
          </div>
        )}

        <div className="mt-6">
          {nextBadge ? (
            <>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-stone-700">
                  Prochain badge&nbsp;: {nextBadge.emoji} {nextBadge.name}
                </p>

                <p className="text-sm font-black text-orange-700">
                  Encore {progress.remainingRecipes} recette
                  {progress.remainingRecipes > 1 ? 's' : ''}
                </p>
              </div>

              <div className="h-4 overflow-hidden rounded-full bg-slate-100 shadow-inner ring-1 ring-bark">
                <div
                  className="h-full rounded-full bg-orange-500 transition-all"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>

              <p className="mt-2 text-sm font-semibold text-stone-500">
                {recipeCount} / {nextBadge.minRecipes} recette{nextBadge.minRecipes > 1 ? 's' : ''} publiée{nextBadge.minRecipes > 1 ? 's' : ''}
              </p>
            </>
          ) : (
            <div className="rounded-2xl bg-orange-500 px-5 py-4 text-espresso">
              <p className="font-black">
                Tous les badges sont débloqués. Niveau légendaire atteint.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {RECIPE_PUBLICATION_BADGES.map((badge) => {
          const unlocked = recipeCount >= badge.minRecipes

          return (
            <article
              key={badge.id}
              className={`p-5 transition rounded-2xl border border-stone-200 bg-stone-50 ${
                unlocked
                  ? 'bg-white ring-bark'
                  : 'bg-stone-50 ring-stone-100'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl text-3xl ${
                    unlocked ? 'bg-orange-100' : 'bg-stone-200 grayscale'
                  }`}
                >
                  {badge.emoji}
                </div>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-black ${
                    unlocked
                      ? 'bg-green-100 text-green-700'
                      : 'bg-stone-200 text-stone-600'
                  }`}
                >
                  {unlocked ? 'Débloqué' : 'Bloqué'}
                </span>
              </div>

              <h3 className="mt-4 text-lg text-stone-950">
                {badge.name}
              </h3>

              <p className="mt-2 text-sm font-semibold leading-6 text-stone-500">
                {badge.description}
              </p>

              <p className="mt-4 rounded-full bg-cream-50 px-4 py-2 text-sm font-black text-orange-700 ring-1 ring-bark">
                {badge.minRecipes} recette{badge.minRecipes > 1 ? 's' : ''}
              </p>
            </article>
          )
        })}
      </div>
    </section>
  )
}