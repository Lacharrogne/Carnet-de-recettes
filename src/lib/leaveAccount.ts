import { forgetCopies } from './offlineAccess'
import { pausePush } from './push'
import { forgetSharing } from './shoppingShares'
import { forgetHabits } from './shoppingHabits'
import { shoppingList } from './shoppingSync'
import { readStoredUser, supabase } from './supabase'

/**
 * Déconnexion : les copies s'effacent de l'appareil. Des courses pas encore
 * envoyées restent rangées pour cette personne. `false` si le réseau manque.
 */
export async function leaveAccount(): Promise<boolean> {
  // Sans réseau, la demande resterait en suspens puis déconnecterait plus tard, par surprise.
  if (!navigator.onLine) return false
  const userId = readStoredUser()?.id
  await pausePush(supabase)
  const { error } = await supabase.auth.signOut({ scope: 'local' })
  if (error && readStoredUser()) return false
  if (userId) {
    shoppingList.forget(userId)
    forgetSharing(userId)
    forgetHabits(userId)
    await forgetCopies(userId)
  }
  return true
}
