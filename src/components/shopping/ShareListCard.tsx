import { useEffect, useState } from 'react'

import { useDialogs } from '../../context/dialogContext'
import {
  buildInviteUrl,
  displayName,
  getListPeople,
  shareRefusal,
  type ListShare,
} from '../../lib/listSharing'
import { saveAdvice } from '../../lib/saveAdvice'
import { refreshShopping } from '../../lib/shoppingSync'
import { useListSharing } from '../../lib/useListSharing'
import {
  cancelPendingInvites,
  createListInvite,
  fetchPendingInvite,
  removeListShare,
} from '../../services/shoppingShares'
import Alert from '../ui/Alert'
import Button from '../ui/Button'

/** Partager la liste de courses par un lien, voir avec qui, retirer ou quitter. */
export default function ShareListCard({ userId }: { userId: string }) {
  const { confirm } = useDialogs()
  const { shares, isAvailable } = useListSharing()
  // `canCancel` : faux tant que la migration 0035 n'est pas passée.
  const [invite, setInvite] = useState({ url: '', membersBefore: 0, canCancel: false })
  const [isCopied, setIsCopied] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState('')

  // Un lien déjà créé reste valable : on le remontre, pour le renvoyer ou l'annuler.
  const memberCount = shares.filter((share) => share.ownerId === userId).length
  useEffect(() => {
    if (!isAvailable) return
    let isCurrent = true
    fetchPendingInvite()
      .then((code) => {
        if (!isCurrent || !code) return
        const url = buildInviteUrl(window.location.origin, code)
        setInvite({ url, membersBefore: memberCount, canCancel: true })
      })
      .catch(() => {
        // Sans réseau : la carte propose simplement un nouveau lien.
      })
    return () => {
      isCurrent = false
    }
  }, [isAvailable, memberCount])

  // Sans réseau : on garde l'indication de partage, sans proposer d'y toucher.
  if (!isAvailable) return null

  const { joined, members } = getListPeople(userId, shares)
  // Quelqu'un vient de rejoindre : ce lien ne sert plus.
  const inviteUrl = members.length > invite.membersBefore ? '' : invite.url

  async function run(action: () => Promise<void>, failure: string) {
    setIsBusy(true)
    setError('')
    try {
      await action()
    } catch (problem) {
      console.error(problem)
      setError(shareRefusal(problem) ?? `${failure} ${saveAdvice(problem)}`)
    } finally {
      setIsBusy(false)
    }
  }

  const createLink = () =>
    run(async () => {
      setIsCopied(false)
      const code = await createListInvite()
      const canCancel = (await fetchPendingInvite().catch(() => null)) === code
      setInvite({
        url: buildInviteUrl(window.location.origin, code),
        membersBefore: members.length,
        canCancel,
      })
    }, 'Le lien n’a pas pu être créé.')

  const cancelLink = () =>
    run(async () => {
      await cancelPendingInvites(userId)
      setInvite({ url: '', membersBefore: 0, canCancel: false })
      setIsCopied(false)
    }, 'Le lien n’a pas pu être annulé, il reste valable.')

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setIsCopied(true)
    } catch {
      setError('Copie impossible : sélectionnez le lien et copiez-le à la main.')
    }
  }

  function sendLink() {
    navigator
      .share({
        title: 'Notre liste de courses',
        text: 'Rejoignez ma liste de courses sur le Carnet de recettes :',
        url: inviteUrl,
      })
      .catch(() => {
        // Envoi annulé : le lien reste affiché.
      })
  }

  async function remove(share: ListShare) {
    const isLeaving = share.memberId === userId
    const name = displayName(isLeaving ? share.ownerEmail : share.memberEmail)
    const isSure = await confirm({
      title: isLeaving ? `Quitter la liste de ${name} ?` : `Retirer ${name} ?`,
      message: isLeaving
        ? 'Les articles restent dans cette liste. Vous repartez avec une liste vide, rien qu’à vous.'
        : 'Cette personne ne verra plus votre liste. Les articles qu’elle a ajoutés y restent.',
      confirmLabel: isLeaving ? 'Quitter' : 'Retirer',
      tone: 'danger',
    })
    if (!isSure) return
    await run(async () => {
      await removeListShare(share)
      await refreshShopping()
    }, isLeaving ? 'Vous utilisez encore cette liste.' : 'Cette personne utilise encore votre liste.')
  }

  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm md:p-6">
      <p className="pop-eyebrow">Courses à plusieurs</p>
      <h2 className="mt-1 text-2xl text-stone-950">
        {joined ? `Vous utilisez la liste de ${displayName(joined.ownerEmail)}` : 'Partager cette liste'}
      </h2>

      {joined ? (
        <>
          <p className="mt-2 max-w-2xl text-stone-600">
            Ce que vous ajoutez ou cochez se voit chez chacun. Vos recettes et votre planning
            restent à vous.
          </p>
          <Button
            type="button"
            variant="secondary"
            className="mt-4"
            disabled={isBusy}
            onClick={() => void remove(joined)}
          >
            Quitter cette liste
          </Button>
        </>
      ) : (
        <>
          <p className="mt-2 max-w-2xl text-stone-600">
            Envoyez un lien : la personne ajoute et coche dans la même liste que vous, avec son
            propre compte. Vos recettes et votre planning ne sont pas partagés.
          </p>

          {members.length > 0 && (
            <ul className="mt-4 grid grid-cols-1 gap-2">
              {members.map((share) => (
                <li
                  key={share.memberId}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3"
                >
                  <span className="min-w-0 truncate font-bold text-stone-900">
                    {share.memberEmail ?? displayName(null)}
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => void remove(share)}
                  >
                    Retirer
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {inviteUrl ? (
            <div className="mt-4 max-w-2xl">
              <input
                readOnly
                value={inviteUrl}
                onFocus={(event) => event.currentTarget.select()}
                aria-label="Lien d’invitation"
                className="pop-field"
              />
              <p className="mt-2 text-sm text-stone-600">
                Valable 7 jours, pour une seule personne.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button type="button" onClick={() => void copyLink()}>
                  {isCopied ? 'Lien copié' : 'Copier le lien'}
                </Button>
                {'share' in navigator && (
                  <Button type="button" variant="secondary" onClick={sendLink}>
                    Envoyer
                  </Button>
                )}
                {invite.canCancel && (
                  <Button type="button" variant="secondary" disabled={isBusy} onClick={() => void cancelLink()}>
                    Annuler ce lien
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <Button type="button" className="mt-4" disabled={isBusy} onClick={() => void createLink()}>
              {isBusy ? 'Un instant…' : members.length > 0 ? 'Inviter une autre personne' : 'Créer un lien'}
            </Button>
          )}
        </>
      )}

      {error && (
        <div className="mt-4">
          <Alert tone="error">{error}</Alert>
        </div>
      )}
    </section>
  )
}
