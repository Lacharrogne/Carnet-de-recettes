import { getStoredUser } from '../lib/supabase'

export async function getCurrentUserId() {
  const {
    data: { user },
    error,
  } = await getStoredUser()

  if (error) {
    throw error
  }

  if (!user) {
    throw new Error('Utilisateur non connecté.')
  }

  return user.id
}
