import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import {
  DEFAULT_SITE,
  SiteIdentity,
  publicImage,
  useSiteName,
} from './site-identity'
import { usePageTitle } from '@/lib/use-page-title'

function Probe() {
  usePageTitle('Sign in')
  return <h1>{useSiteName()}</h1>
}
describe('installation identity', () => {
  it('uses the default before setup, then updates the visible site name and document title', () => {
    const view = render(<Probe />)
    expect(screen.getByRole('heading')).toHaveTextContent(DEFAULT_SITE)
    view.rerender(
      <SiteIdentity.Provider
        value={{
          displayName: 'Birch HOA',
          siteName: 'Birch Portal',
          logoUrl: null,
          primaryColor: null,
          accentColor: null,
          sidebarColor: null,
          faviconUrl: null,
        }}
      >
        <Probe />
      </SiteIdentity.Provider>,
    )
    expect(document.title).toBe('Sign in · Birch Portal')
    expect(screen.getByRole('heading')).toHaveTextContent('Birch Portal')
  })
  it('uses public HTTPS and static assets, never protected API routes or credentialed URLs', () => {
    expect(publicImage('/favicon.svg')).toContain('/favicon.svg')
    expect(publicImage('https://example.org/logo.png')).toBe(
      'https://example.org/logo.png',
    )
    for (const src of [
      '/api/uploads/id',
      '//example.org/x',
      'javascript:alert(1)',
      'https://x:y@example.org/x',
      '/assets/../api/uploads/id',
    ])
      expect(publicImage(src)).toBeUndefined()
  })
})
