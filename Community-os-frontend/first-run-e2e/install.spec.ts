import { expect, test } from '@playwright/test'
import { withDb } from '../e2e/db'

test('an owner launches once, edits branding, and a fresh visitor sees it', async ({
  page,
  browser,
  request,
}) => {
  const dbUrl = process.env.DATABASE_URL
    ? new URL(process.env.DATABASE_URL)
    : undefined
  if (
    !process.env.HOA_SETUP_KEY ||
    !dbUrl ||
    !['127.0.0.1', 'localhost'].includes(dbUrl.hostname) ||
    dbUrl.pathname !== '/community_os_wizard_test'
  ) {
    throw new Error(
      'Use a disposable local community_os_wizard_test DB and test-only HOA_SETUP_KEY.',
    )
  }
  const key = process.env.HOA_SETUP_KEY
  expect(
    await withDb(
      async (c) =>
        (await c.query('SELECT count(*)::int AS n FROM "Community"')).rows[0].n,
    ),
  ).toBe(0)
  expect(
    (await (await request.get('/api/public/hoa/setup')).json()).data.state,
  ).toBe('ready')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page).toHaveURL(/\/get-started$/)
  await page.getByLabel('Installation key').fill('incorrect-key-'.repeat(3))
  await page.getByRole('button', { name: 'Verify key' }).click()
  await expect(page.getByRole('alert')).toContainText(/invalid|unavailable/i)
  await page.getByLabel('Installation key').fill(key)
  await page.getByRole('button', { name: 'Verify key' }).click()
  await page.getByLabel('Community name').fill('Birch HOA')
  await page.getByLabel('Community address').fill('11 Birch Street, Test City')
  await page
    .getByLabel('HOA email (President sign-in)')
    .fill('president@example.test')
  const next = page.getByRole('button', { name: 'Continue', exact: true })
  await next.click()
  await page.getByLabel('Website name').fill('Birch Portal')
  await page.getByLabel('Site description').fill('A place for Birch residents.')
  await page.getByLabel('Public favicon URL or path').fill('/favicon.svg')
  await page.getByLabel('Primary color').fill('#145a74')
  await next.click()
  await page.getByRole('checkbox', { name: /Pet Registration/ }).check()
  await next.click()
  await page.getByLabel('First name', { exact: true }).fill('Pat')
  await page.getByLabel('Last name', { exact: true }).fill('Birch')
  await page.getByLabel('Password', { exact: true }).fill('ExampleOwner1!')
  await page.getByLabel('Confirm password').fill('ExampleOwner1!')
  await next.click()
  await expect(
    page.getByRole('heading', { name: 'Review and launch' }),
  ).toBeVisible()
  await expect(
    page.getByText('Pet Registration & Management', { exact: true }),
  ).toBeVisible()
  await expect(page.getByText(key, { exact: true })).toHaveCount(0)
  await expect(page.getByText('ExampleOwner1!', { exact: true })).toHaveCount(0)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true)
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByLabel('First name', { exact: true })).toHaveValue(
    'Pat',
  )
  await next.click()
  await page.getByRole('button', { name: 'Create community' }).click()
  await expect(page).toHaveURL(/\/app\/dashboard$/, { timeout: 15000 })
  await page.setViewportSize({ width: 1280, height: 840 })
  await page.goto('/app/settings')
  await page.getByRole('tab', { name: 'Branding' }).click()
  await expect(page.getByLabel('Website name')).toHaveValue('Birch Portal')
  await page.getByLabel('Website name').fill('Birch Neighbors')
  await page.getByRole('button', { name: 'Save branding' }).click()
  await expect
    .poll(
      async () =>
        (await (await request.get('/api/public/branding')).json()).data
          .siteName,
    )
    .toBe('Birch Neighbors')
  const guest = await browser.newContext({ baseURL: 'http://127.0.0.1:5173' })
  try {
    const login = await guest.newPage()
    await login.goto('/get-started')
    await expect(login).toHaveURL(/\/login$/)
    await expect(
      login.getByRole('heading', { name: 'Birch Neighbors' }),
    ).toBeVisible()
    await expect(login).toHaveTitle('Sign in · Birch Neighbors')
    await login.goto('/')
    await expect(login.getByText('A place for Birch residents.')).toBeVisible()
    await login.goto('/register')
    await expect(
      login.getByText('Birch Neighbors', { exact: true }),
    ).toBeVisible()
  } finally {
    await guest.close()
  }
})
