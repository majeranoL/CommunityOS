export interface BrandingData {
  siteName?: string | null
  siteDescription?: string | null
  displayName: string
  logoUrl: string | null
  primaryColor: string | null
  accentColor: string | null
  sidebarColor: string | null
  faviconUrl: string | null
}

export interface BrandingUpdateInput {
  siteName?: string
  siteDescription?: string
  primaryColor?: string
  accentColor?: string
  sidebarColor?: string
  faviconUrl?: string
  logoUrl?: string
}
