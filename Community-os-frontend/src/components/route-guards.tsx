import { SiteMark, useSiteName } from '@/features/branding/site-identity'
import { useEnabledFeatures } from '@/features/features/hooks/use-enabled-features'
import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuthStore } from '@/store/auth-store'

export function FullPageLoader() {
  const siteName = useSiteName()
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
        <SiteMark />
      </div>
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading {siteName}…
      </p>
    </div>
  )
}

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { status } = useAuthStore()
  const location = useLocation()

  if (status === 'loading' || status === 'idle') {
    return <FullPageLoader />
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return children
}

export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { status } = useAuthStore()

  if (status === 'loading' || status === 'idle') {
    return <FullPageLoader />
  }

  if (status === 'authenticated') {
    return <Navigate to="/app/dashboard" replace />
  }

  return children
}

export function PermissionRoute({
  permission,
  feature,
  children,
}: {
  permission: string
  feature?: string
  children: ReactNode
}) {
  const user = useAuthStore((state) => state.user)

  if (!user?.permissions.includes(permission)) {
    return <Navigate to="/app/announcements" replace />
  }

  return feature ? <ModuleRoute code={feature}>{children}</ModuleRoute> : children
}

function ModuleRoute({ code, children }: { code: string; children: ReactNode }) {
  const modules = useEnabledFeatures()
  if (modules.isPending) return <FullPageLoader />
  if (modules.isError) {
    return <button onClick={() => void modules.refetch()}>Retry loading modules</button>
  }
  return modules.data.some((item) => item.code === code)
    ? children
    : <Navigate to="/app/announcements" replace />
}
