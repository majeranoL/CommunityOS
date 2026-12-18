import type { ReactNode } from 'react'
import { useStorefrontCommunity } from '@/features/storefront/hooks/use-storefront'
import { StorefrontContext } from '@/features/storefront/storefront-context'

export function StorefrontProvider({
  slug,
  children,
}: {
  slug: string | undefined
  children: ReactNode
}) {
  const { data: community } = useStorefrontCommunity(slug)

  return (
    <StorefrontContext.Provider value={community ?? null}>
      {children}
    </StorefrontContext.Provider>
  )
}
