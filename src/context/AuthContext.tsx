import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { readStoredSession, supabase } from '../lib/supabase'
import { AuthContext } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => readStoredSession())
  const [loading, setLoading] = useState(session === null)

  // Même personne, même jeton : garder l'objet évite de tout recharger.
  const updateSession = (next: Session | null) =>
    setSession((current) =>
      current?.access_token === next?.access_token && current?.user.id === next?.user.id
        ? current
        : next,
    )

  useEffect(() => {
    async function loadSession() {
      const { data } = await supabase.auth.getSession()
      // Session expirée et réseau absent : la personne reste connectée.
      updateSession(data.session ?? readStoredSession())
      setLoading(false)
    }

    loadSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      updateSession(newSession ?? (event === 'SIGNED_OUT' ? null : readStoredSession()))
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  return (
    <AuthContext.Provider
      value={{ session, user: session?.user ?? null, loading }}
    >
      {children}
    </AuthContext.Provider>
  )
}