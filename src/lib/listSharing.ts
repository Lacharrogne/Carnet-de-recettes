/**
 * Liste de courses partagée : logique pure.
 *
 * Il n'y a qu'une liste commune, celle de la personne qui a invité : la colonne
 * `user_id` des articles porte son identifiant. Les droits sont vérifiés par la
 * base (migration 0032).
 */
export type ListShare = {
  ownerId: string
  memberId: string
  ownerEmail: string | null
  memberEmail: string | null
}

const INVITE_CODE = /^[0-9a-f]{32}$/
const INVITE_PATH = '/rejoindre/'

export const isInviteCode = (value: string | null | undefined): value is string =>
  typeof value === 'string' && INVITE_CODE.test(value)

/** Lit le code d'un lien `/rejoindre/<code>` ; `null` pour tout autre chemin. */
export function parseInvitePath(pathname: string): string | null {
  if (!pathname.startsWith(INVITE_PATH)) return null
  const code = pathname.slice(INVITE_PATH.length).replace(/\/+$/, '').toLowerCase()
  return isInviteCode(code) ? code : null
}

export const buildInviteUrl = (origin: string, code: string) =>
  `${origin.replace(/\/+$/, '')}${INVITE_PATH}${code}`

/** À qui appartient la liste utilisée par cette personne. */
export function getListOwner(userId: string, shares: ListShare[]): string {
  return shares.find((share) => share.memberId === userId)?.ownerId ?? userId
}

/** Autres personnes de la liste, telles que celle-ci peut les reconnaître. */
export function getListPeople(userId: string, shares: ListShare[]) {
  const joined = shares.find((share) => share.memberId === userId)
  return {
    /** La personne dont on utilise la liste, si ce n'est pas la sienne. */
    joined: joined ?? null,
    members: shares.filter((share) => share.ownerId === userId),
    names: joined
      ? [displayName(joined.ownerEmail)]
      : shares.filter((share) => share.ownerId === userId).map((share) => displayName(share.memberEmail)),
  }
}

/** La partie avant l'arobase. */
export function displayName(email: string | null | undefined): string {
  return email?.split('@')[0]?.trim() || 'une autre personne'
}

/** « lea », « lea et tom », « lea, tom et zoe ». */
export function joinNames(names: string[]): string {
  if (names.length < 2) return names.join('')
  return `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}`
}

const MESSAGES: Record<string, string> = {
  invitation_invalide:
    'Ce lien n’est plus valable : il a déjà servi, ou il a plus de 7 jours. Demandez-en un nouveau.',
  propre_invitation: 'Ce lien vient de votre compte : envoyez-le à la personne avec qui vous faites les courses.',
  deja_membre: 'Vous utilisez déjà la liste d’une autre personne. Quittez-la d’abord.',
  liste_deja_partagee: 'D’autres personnes utilisent déjà votre liste. Retirez-les d’abord pour rejoindre celle-ci.',
  liste_complete: 'Cette liste est déjà partagée avec 5 personnes.',
  trop_invitations: 'Vous avez déjà 5 liens en attente. Utilisez-en un, ou attendez qu’ils expirent.',
}

/** Message d'un refus prévu par la base ; `null` pour les autres erreurs. */
export function shareRefusal(error: unknown): string | null {
  return MESSAGES[String((error as { message?: unknown } | null)?.message ?? '')] ?? null
}
