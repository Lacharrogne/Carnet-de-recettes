import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { useAuth } from '../../context/useAuth'
import { authLinks } from '../../lib/returnPath'
import { shareRefusal } from '../../lib/listSharing'
import { saveAdvice } from '../../lib/saveAdvice'
import { forgetInvite } from '../../lib/shoppingShares'
import { refreshShopping } from '../../lib/shoppingSync'
import { useListSharing } from '../../lib/useListSharing'
import { acceptListInvite } from '../../services/shoppingShares'
import Alert from '../ui/Alert'
import Button from '../ui/Button'

const { signUp, signIn } = authLinks('/shopping-list')

/** Invitation ouverte par un lien : visible sur toutes les pages jusqu'à la réponse. */
export default function JoinListCard() {
  const { user } = useAuth()
  const { invite } = useListSharing()
  const navigate = useNavigate()
  const [isJoining, setIsJoining] = useState(false)
  const [error, setError] = useState('')
  const [isOver, setIsOver] = useState(false)

  if (!invite) return null

  async function join(code: string) {
    setIsJoining(true)
    setError('')
    try {
      // D'abord ce qui attend ici : ces articles doivent suivre.
      await refreshShopping()
      await acceptListInvite(code)
      await refreshShopping()
      forgetInvite()
      navigate('/shopping-list')
    } catch (problem) {
      console.error(problem)
      const refusal = shareRefusal(problem)
      setIsOver(refusal !== null)
      setError(refusal ?? `La liste n’a pas pu être rejointe. ${saveAdvice(problem)}`)
    } finally {
      setIsJoining(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 md:px-8">
      <section className="rounded-3xl bg-white p-5 shadow-sm md:p-6">
        <p className="pop-eyebrow">Invitation</p>
        <h2 className="mt-1 text-2xl text-stone-950">Une liste de courses à partager</h2>
        <p className="mt-2 max-w-2xl text-stone-600">
          {user
            ? 'En acceptant, vos articles actuels s’ajoutent à la liste commune, et chacun voit ce que l’autre ajoute ou coche. Vos adresses e-mail seront visibles entre vous.'
            : 'Connectez-vous ou créez votre compte pour rejoindre la liste.'}
        </p>

        {error && (
          <div className="mt-4">
            <Alert tone="error">{error}</Alert>
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {!user ? (
            <>
              <Button to={signUp}>Créer mon carnet</Button>
              <Button to={signIn}>J’ai déjà un compte</Button>
            </>
          ) : (
            !isOver && (
              <Button type="button" disabled={isJoining} onClick={() => void join(invite)}>
                {isJoining ? 'Un instant…' : 'Rejoindre la liste'}
              </Button>
            )
          )}
          <Button type="button" variant="secondary" disabled={isJoining} onClick={forgetInvite}>
            {isOver ? 'Fermer' : 'Refuser'}
          </Button>
        </div>
      </section>
    </div>
  )
}
