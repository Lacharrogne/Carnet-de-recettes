// Source unique des styles visuels par catégorie de recette.
//
// Regroupe trois familles de styles auparavant dupliquées :
//  - HomeCardStyle    : cartes « grandes familles » (HomePage + RecipesPage)
//  - RecipeCardStyle  : carte de recette (RecipeCard)
//  - CategoryAmbience : ambiance de la page résultats par catégorie (RecipesPage)
//
// Les valeurs sont reprises telles quelles pour rester iso-visuel.

// ---------------------------------------------------------------------------
// Cartes « grandes familles » (HomePage / RecipesPage)
// ---------------------------------------------------------------------------

export type HomeCardStyle = {
  cardBg: string
  border: string
  iconBg: string
  badgeBg: string
  badgeText: string
  accentText: string
  subtleText: string
  topGlow: string
  bottomGlow: string
  miniIcons: string[]
}

const DEFAULT_HOME_CARD_STYLE: HomeCardStyle = {
  cardBg: 'bg-cream-50',
  border: 'border-espresso',
  iconBg: 'bg-white',
  badgeBg: 'bg-white',
  badgeText: 'text-espresso',
  accentText: 'text-terracotta-deep',
  subtleText: 'text-cacao',
  topGlow: 'bg-terracotta-soft',
  bottomGlow: 'bg-honey-soft',
  miniIcons: ['🍽️', '✨'],
}

const HOME_CARD_STYLES: Record<string, HomeCardStyle> = {
  'Apéritifs & entrées': {
    cardBg: 'bg-sage-soft',
    border: 'border-espresso',
    iconBg: 'bg-white',
    badgeBg: 'bg-white',
    badgeText: 'text-espresso',
    accentText: 'text-sage-deep',
    subtleText: 'text-cacao',
    topGlow: 'bg-sage-soft',
    bottomGlow: 'bg-sage-soft',
    miniIcons: ['🫒', '🍅'],
  },

  'Plats & accompagnements': {
    cardBg: 'bg-terracotta-soft',
    border: 'border-espresso',
    iconBg: 'bg-white',
    badgeBg: 'bg-white',
    badgeText: 'text-espresso',
    accentText: 'text-terracotta-deep',
    subtleText: 'text-cacao',
    topGlow: 'bg-terracotta-soft',
    bottomGlow: 'bg-terracotta-soft',
    miniIcons: ['🍝', '🥘'],
  },

  'Desserts & goûters': {
    cardBg: 'bg-bonbon-soft',
    border: 'border-espresso',
    iconBg: 'bg-white',
    badgeBg: 'bg-white',
    badgeText: 'text-espresso',
    accentText: 'text-bonbon-deep',
    subtleText: 'text-cacao',
    topGlow: 'bg-bonbon-soft',
    bottomGlow: 'bg-bonbon-soft',
    miniIcons: ['🍓', '🧁'],
  },

  'Petit-déjeuner & brunch': {
    cardBg: 'bg-honey-soft',
    border: 'border-espresso',
    iconBg: 'bg-white',
    badgeBg: 'bg-white',
    badgeText: 'text-espresso',
    accentText: 'text-honey-deep',
    subtleText: 'text-cacao',
    topGlow: 'bg-honey-soft',
    bottomGlow: 'bg-honey-soft',
    miniIcons: ['☕', '🥐'],
  },

  Boissons: {
    cardBg: 'bg-electrique-soft',
    border: 'border-espresso',
    iconBg: 'bg-white',
    badgeBg: 'bg-white',
    badgeText: 'text-espresso',
    accentText: 'text-electrique-deep',
    subtleText: 'text-cacao',
    topGlow: 'bg-electrique-soft',
    bottomGlow: 'bg-electrique-soft',
    miniIcons: ['🍋', '🧊'],
  },

  'Vegan & Végétarien': {
    cardBg: 'bg-lilas-soft',
    border: 'border-espresso',
    iconBg: 'bg-white',
    badgeBg: 'bg-white',
    badgeText: 'text-espresso',
    accentText: 'text-lilas-deep',
    subtleText: 'text-cacao',
    topGlow: 'bg-lilas-soft',
    bottomGlow: 'bg-lilas-soft',
    miniIcons: ['🥑', '🌿'],
  },
}

const FALLBACK_HOME_CARD_STYLES: HomeCardStyle[] = [
  DEFAULT_HOME_CARD_STYLE,
  {
    cardBg: 'bg-honey-soft',
    border: 'border-espresso',
    iconBg: 'bg-white',
    badgeBg: 'bg-white',
    badgeText: 'text-espresso',
    accentText: 'text-honey-deep',
    subtleText: 'text-cacao',
    topGlow: 'bg-honey-soft',
    bottomGlow: 'bg-honey-soft',
    miniIcons: ['🍴', '✨'],
  },
  {
    cardBg: 'bg-electrique-soft',
    border: 'border-espresso',
    iconBg: 'bg-white',
    badgeBg: 'bg-white',
    badgeText: 'text-espresso',
    accentText: 'text-electrique-deep',
    subtleText: 'text-cacao',
    topGlow: 'bg-electrique-soft',
    bottomGlow: 'bg-electrique-soft',
    miniIcons: ['🍽️', '⭐'],
  },
]

export function getHomeCardStyle(
  categoryLabel: string,
  index: number,
): HomeCardStyle {
  return (
    HOME_CARD_STYLES[categoryLabel] ??
    FALLBACK_HOME_CARD_STYLES[index % FALLBACK_HOME_CARD_STYLES.length]
  )
}

// ---------------------------------------------------------------------------
// Carte de recette (RecipeCard)
// ---------------------------------------------------------------------------

export type RecipeCardStyle = {
  cardBg: string
  imageBg: string
  ring: string
  badgeBg: string
  badgeText: string
  accentText: string
  arrowBg: string
  blob: string
  decorations: string[]
}

const DEFAULT_RECIPE_CARD_STYLE: RecipeCardStyle = {
  cardBg: 'bg-white',
    imageBg: 'bg-terracotta-soft',
    ring: 'ring-bark',
    badgeBg: 'bg-white',
    badgeText: 'text-terracotta-deep',
    accentText: 'text-terracotta-deep',
    arrowBg:
      'bg-terracotta-soft text-espresso ring-1 ring-bark group-hover:bg-terracotta group-hover:text-espresso',
    blob: 'bg-terracotta-soft',
    decorations: ['🍽️', '✨'],
}

const RECIPE_CARD_STYLES: Record<string, RecipeCardStyle> = {
  'Apéritifs & entrées': {
    cardBg: 'bg-white',
    imageBg: 'bg-sage-soft',
    ring: 'ring-bark',
    badgeBg: 'bg-white',
    badgeText: 'text-sage-deep',
    accentText: 'text-sage-deep',
    arrowBg:
      'bg-sage-soft text-espresso ring-1 ring-bark group-hover:bg-sage group-hover:text-espresso',
    blob: 'bg-sage-soft',
    decorations: ['🫒', '🍅'],
  },

  'Plats & accompagnements': {
    cardBg: 'bg-white',
    imageBg: 'bg-terracotta-soft',
    ring: 'ring-bark',
    badgeBg: 'bg-white',
    badgeText: 'text-terracotta-deep',
    accentText: 'text-terracotta-deep',
    arrowBg:
      'bg-terracotta-soft text-espresso ring-1 ring-bark group-hover:bg-terracotta group-hover:text-espresso',
    blob: 'bg-terracotta-soft',
    decorations: ['🍝', '🥘'],
  },

  'Desserts & goûters': {
    cardBg: 'bg-white',
    imageBg: 'bg-bonbon-soft',
    ring: 'ring-bark',
    badgeBg: 'bg-white',
    badgeText: 'text-bonbon-deep',
    accentText: 'text-bonbon-deep',
    arrowBg:
      'bg-bonbon-soft text-espresso ring-1 ring-bark group-hover:bg-bonbon group-hover:text-espresso',
    blob: 'bg-bonbon-soft',
    decorations: ['🍓', '🧁'],
  },

  'Petit-déjeuner & brunch': {
    cardBg: 'bg-white',
    imageBg: 'bg-honey-soft',
    ring: 'ring-bark',
    badgeBg: 'bg-white',
    badgeText: 'text-honey-deep',
    accentText: 'text-honey-deep',
    arrowBg:
      'bg-honey-soft text-espresso ring-1 ring-bark group-hover:bg-honey group-hover:text-espresso',
    blob: 'bg-honey-soft',
    decorations: ['☕', '🥐'],
  },

  Boissons: {
    cardBg: 'bg-white',
    imageBg: 'bg-electrique-soft',
    ring: 'ring-bark',
    badgeBg: 'bg-white',
    badgeText: 'text-electrique-deep',
    accentText: 'text-electrique-deep',
    arrowBg:
      'bg-electrique-soft text-espresso ring-1 ring-bark group-hover:bg-electrique group-hover:text-espresso',
    blob: 'bg-electrique-soft',
    decorations: ['🍋', '🧊'],
  },

  'Vegan & Végétarien': {
    cardBg: 'bg-white',
    imageBg: 'bg-lilas-soft',
    ring: 'ring-bark',
    badgeBg: 'bg-white',
    badgeText: 'text-lilas-deep',
    accentText: 'text-lilas-deep',
    arrowBg:
      'bg-lilas-soft text-espresso ring-1 ring-bark group-hover:bg-lilas group-hover:text-espresso',
    blob: 'bg-lilas-soft',
    decorations: ['🥑', '🌿'],
  },

  // Ancien libellé, conservé pour les recettes enregistrées avant le renommage.
  Végétarien: {
    cardBg: 'bg-white',
    imageBg: 'bg-lilas-soft',
    ring: 'ring-bark',
    badgeBg: 'bg-white',
    badgeText: 'text-lilas-deep',
    accentText: 'text-lilas-deep',
    arrowBg:
      'bg-lilas-soft text-espresso ring-1 ring-bark group-hover:bg-lilas group-hover:text-espresso',
    blob: 'bg-lilas-soft',
    decorations: ['🥑', '🌿'],
  },
}

export function getRecipeCardStyle(category: string): RecipeCardStyle {
  return RECIPE_CARD_STYLES[category] ?? DEFAULT_RECIPE_CARD_STYLE
}

// ---------------------------------------------------------------------------
// Ambiance de la page résultats par catégorie (RecipesPage)
// ---------------------------------------------------------------------------

export type CategoryAmbience = {
  pageBg: string
  ring: string
  accentText: string
  buttonText: string
  buttonHover: string
  glowOne: string
  glowTwo: string
  emojis: string[]
}

const DEFAULT_CATEGORY_AMBIENCE: CategoryAmbience = {
  pageBg: 'bg-white',
    ring: 'ring-bark',
    accentText: 'text-terracotta-deep',
    buttonText: 'text-terracotta-deep',
    buttonHover: 'hover:bg-white',
    glowOne: 'bg-terracotta-soft',
    glowTwo: 'bg-terracotta-soft',
    emojis: ['🍽️', '✨', '🥄'],
}

const CATEGORY_AMBIENCES: Record<string, CategoryAmbience> = {
  'Apéritifs & entrées': {
    pageBg: 'bg-sage-soft',
    ring: 'ring-bark',
    accentText: 'text-sage-deep',
    buttonText: 'text-sage-deep',
    buttonHover: 'hover:bg-white',
    glowOne: 'bg-sage-soft',
    glowTwo: 'bg-sage-soft',
    emojis: ['🫒', '🍅', '🥖', '🧀'],
  },

  'Plats & accompagnements': {
    pageBg: 'bg-terracotta-soft',
    ring: 'ring-bark',
    accentText: 'text-terracotta-deep',
    buttonText: 'text-terracotta-deep',
    buttonHover: 'hover:bg-white',
    glowOne: 'bg-terracotta-soft',
    glowTwo: 'bg-terracotta-soft',
    emojis: ['🍝', '🥘', '🧄', '🥔'],
  },

  'Desserts & goûters': {
    pageBg: 'bg-bonbon-soft',
    ring: 'ring-bark',
    accentText: 'text-bonbon-deep',
    buttonText: 'text-bonbon-deep',
    buttonHover: 'hover:bg-white',
    glowOne: 'bg-bonbon-soft',
    glowTwo: 'bg-bonbon-soft',
    emojis: ['🍓', '🧁', '🍫', '🍰'],
  },

  'Petit-déjeuner & brunch': {
    pageBg: 'bg-honey-soft',
    ring: 'ring-bark',
    accentText: 'text-honey-deep',
    buttonText: 'text-honey-deep',
    buttonHover: 'hover:bg-white',
    glowOne: 'bg-honey-soft',
    glowTwo: 'bg-honey-soft',
    emojis: ['☕', '🥐', '🍯', '🥞'],
  },

  Boissons: {
    pageBg: 'bg-electrique-soft',
    ring: 'ring-bark',
    accentText: 'text-electrique-deep',
    buttonText: 'text-electrique-deep',
    buttonHover: 'hover:bg-white',
    glowOne: 'bg-electrique-soft',
    glowTwo: 'bg-electrique-soft',
    emojis: ['🍋', '🧊', '🥤', '🍹'],
  },

  'Vegan & Végétarien': {
    pageBg: 'bg-lilas-soft',
    ring: 'ring-bark',
    accentText: 'text-lilas-deep',
    buttonText: 'text-lilas-deep',
    buttonHover: 'hover:bg-white',
    glowOne: 'bg-lilas-soft',
    glowTwo: 'bg-lilas-soft',
    emojis: ['🥑', '🥦', '🌿', '🥬'],
  },
}

export function getCategoryAmbience(
  categoryLabel: string | null,
): CategoryAmbience | null {
  if (!categoryLabel) return null

  return CATEGORY_AMBIENCES[categoryLabel] ?? DEFAULT_CATEGORY_AMBIENCE
}

/** Emoji qui jaillissent au clic sur une famille (animations ludiques). */
export function getCategoryBurst(categoryLabel: string): string {
  const emojis = CATEGORY_AMBIENCES[categoryLabel]?.emojis ?? ['🍽️', '✨', '🥄']
  return emojis.join(',')
}
