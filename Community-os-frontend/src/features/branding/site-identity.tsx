import { createContext, useContext, useState } from 'react'
import type { BrandingData } from './types/branding'

export const DEFAULT_SITE = 'CommunityOS'
export const DEFAULT_DESCRIPTION =
  'CommunityOS — HOA & community management platform'
export const SiteIdentity = createContext<BrandingData | null>(null)
export const useSiteIdentity = () => useContext(SiteIdentity)
export const useSiteName = () => useSiteIdentity()?.siteName || DEFAULT_SITE

export function publicImage(value?: string | null) {
  if (!value || /[\s\\]/.test(value)) return undefined
  try {
    const url = new URL(value, window.location.origin)
    if (
      url.username ||
      url.password ||
      /^(?:\/api)(?:\/|$)/i.test(url.pathname)
    )
      return undefined
    if (
      value.startsWith('/') &&
      !value.startsWith('//') &&
      url.origin === window.location.origin
    )
      return url.href
    return /^https:\/\//i.test(value) && url.protocol === 'https:'
      ? url.href
      : undefined
  } catch {
    return undefined
  }
}

export function SiteMark({ className }: { className?: string }) {
  const identity = useSiteIdentity()
  const name = useSiteName()
  const logo = publicImage(identity?.logoUrl)
  const [failed, setFailed] = useState<string>()
  return logo && logo !== failed ? (
    <img
      alt=""
      src={logo}
      referrerPolicy="no-referrer"
      className={className || 'h-full w-full rounded-[inherit] object-contain'}
      onError={() => setFailed(logo)}
    />
  ) : (
    <span aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
  )
}
