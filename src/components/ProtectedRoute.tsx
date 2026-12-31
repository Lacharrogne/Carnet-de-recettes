import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { accountReason } from '../lib/accountReasons'
import { AccountNeeded } from './AccountNeeded'

export default function ProtectedRoute({
  children,
}: {
  children: ReactNode
}) {
  const { user, loading } = useAuth()
  const { pathname, search } = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-terracotta-deep" />
      </div>
    )
  }

  if (!user) {
    return <AccountNeeded reason={accountReason(pathname)} from={pathname + search} />
  }

  return <>{children}</>
}