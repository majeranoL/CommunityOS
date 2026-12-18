import { useSiteName } from '@/features/branding/site-identity'
import { useEffect } from 'react'

export function usePageTitle(title?: string) {
  const name = useSiteName()
  useEffect(() => {
    const previous = document.title
    document.title = title ? `${title} · ${name}` : name
    return () => {
      document.title = previous
    }
  }, [name, title])
}
