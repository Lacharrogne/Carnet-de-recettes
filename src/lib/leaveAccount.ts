import { forgetCopies } from './offlineAccess'
import { shoppingList } from './shoppingSync'
import { readStoredUser, supabase } from './supabase'

/**
 * Déconnexion : les copies s'effacent de l'appareil. Des courses pas encore
 * envoyées restent rangées pour cette personne. `false` si le réseau manque.
 */
export async function leaveAccount(): Promise<boolean> {
  const userId = readStoredUser()?.id
  const { error } = await supabase.auth.signOut()
  if (error && readStoredUser()) return false
  if (userId) {
    shoppingList.forget(userId)
    await forgetCopies(userId)
  }
  return true
}
