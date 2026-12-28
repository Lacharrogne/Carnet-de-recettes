import { createClient } from '@supabase/supabase-js'

import { createOfflineAccess } from './offlineAccess'
import { isSharedDomain, sharedAuthStorage } from './sharedAuthStorage'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey =
  import.meta.env.VITE_SUPABASE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Variables Supabase manquantes dans .env.local')
}

const offline = createOfflineAccess({
  url: supabaseUrl,
  key: supabaseKey,
  storage: () => (isSharedDomain() ? sharedAuthStorage : window.localStorage),
  // Tables seulement lues. Le planning, l'historique et la liste de courses ont
  // leur propre synchronisation et doivent toujours lire le vrai compte.
  copies: [
    'recipes',
    'favorites',
    'recipe_notes',
    'recipe_collections',
    'recipe_collection_items',
    'recipe_reviews',
    'recipe_review_likes',
    'recipe_review_replies',
    'profiles',
    'user_follows',
  ],
})

export const { readStoredUser, readStoredSession } = offline

/** Personne connectée, sans aller-retour réseau : la base vérifie de toute façon les droits. */
export async function getStoredUser() {
  return { data: { user: readStoredUser() }, error: null as Error | null }
}

// Sur `*.lescarnets.app`, la session est partagée entre les sous-domaines
// (SSO) via un cookie sur le domaine racine ; ailleurs, comportement par défaut.
const authOptions = isSharedDomain()
  ? {
      global: { fetch: offline.fetch },
      auth: {
        storage: sharedAuthStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    }
  : { global: { fetch: offline.fetch } }

export const supabase = offline.attach(createClient(supabaseUrl, supabaseKey, authOptions))
