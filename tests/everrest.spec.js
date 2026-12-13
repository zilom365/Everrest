import { test, expect } from '@playwright/test'

// =========================================
// EVERREST AUTOMATED TESTING
// =========================================

// Simulated database responses for UI testing.

test.beforeEach(async ({ page }) => {
  await page.route('https://everrest-test.supabase.co/**', async route => {
    const url = new URL(route.request().url())

    if (url.pathname.includes('/auth/v1/token')) {
      return route.fulfill({
        status: 400,
        json: {
          error: 'invalid_grant',
          error_description: 'Invalid login credentials',
          message: 'Invalid login credentials',
        },
      })
    }

    if (url.pathname.includes('/rest/v1/public_memorials')) {
      const search = decodeURIComponent(url.search)

      const records = search.includes('Rahman')
        ? [
            {
              deceased_record_id: 'test-record-001',
              public_name: 'Test Rahman',
              public_slug: 'test-rahman',
              cemetery_id: 'cemetery-001',
              cemetery_name: 'Test Cemetery',
              section_name: 'Section A',
              row_label: '01',
              plot_number: '12',
              birth_year: 1950,
              death_year: 2020,
            },
          ]
        : []

      return route.fulfill({
        status: 200,
        json: records,
      })
    }

    return route.fulfill({
      status: 200,
      json: [],
    })
  })
})

// =========================================
// HOMEPAGE TESTING
// =========================================

test('AT-01 Homepage loads successfully', async ({ page }) => {
  const response = await page.goto('/')

  expect(response.ok()).toBeTruthy()

  await expect(
    page.getByRole('heading', {
      name: /Remember beautifully/i,
    })
  ).toBeVisible()
})

test('AT-02 EverRest logo is visible', async ({ page }) => {
  await page.goto('/')

  await expect(
    page.getByRole('link', {
      name: 'EverRest home',
    }).first()
  ).toBeVisible()
})

test('AT-03 Main navigation is visible', async ({ page }) => {
  await page.goto('/')

  await expect(
    page.getByRole('navigation', {
      name: 'Main navigation',
    })
  ).toBeVisible()
})

test('AT-04 Search button is visible', async ({ page }) => {
  await page.goto('/')

  await expect(
    page.getByRole('button', {
      name: 'Search',
      exact: true,
    }).first()
  ).toBeVisible()
})

// =========================================
// SEARCH FUNCTIONALITY
// =========================================

test('AT-05 Find a loved one navigation', async ({ page }) => {
  await page.goto('/')

  await page.getByRole('navigation', {
    name: 'Main navigation',
  }).getByText('Find a loved one').click()

  await expect(page).toHaveURL(/\/find$/)

  await expect(
    page.getByRole('heading', {
      name: 'A thoughtful place to begin.',
    })
  ).toBeVisible()
})

test('AT-06 Empty search validation', async ({ page }) => {
  await page.goto('/find')

  const input = page.locator('input[name="q"]')

  await page.getByRole('button', {
    name: 'Search',
    exact: true,
  }).click()

  const valid = await input.evaluate(
    element => element.checkValidity()
  )

  expect(valid).toBe(false)
})

test('AT-07 Search displays matching memorial', async ({ page }) => {
  await page.goto('/find')

  await page.locator('input[name="q"]').fill('Rahman')

  await page.getByRole('button', {
    name: 'Search',
    exact: true,
  }).click()

  await expect(page).toHaveURL(/q=Rahman/)

  await expect(
    page.getByRole('heading', {
      name: 'Test Rahman',
      exact: true,
    })
  ).toBeVisible()
})

test('AT-08 No matching search results', async ({ page }) => {
  await page.goto('/find')

  await page.locator('input[name="q"]').fill('UnknownXYZ')

  await page.getByRole('button', {
    name: 'Search',
    exact: true,
  }).click()

  await expect(
    page.getByText(/No published memorials or cemeteries/i)
  ).toBeVisible()
})

// =========================================
// CEMETERY MAP TESTING
// =========================================

test('AT-09 Cemetery map navigation', async ({ page }) => {
  await page.goto('/')

  await page.getByRole('navigation', {
    name: 'Main navigation',
  }).getByText('Cemetery map').click()

  await expect(page).toHaveURL(/\/cemeteries\/map$/)

  await expect(
    page.getByRole('heading', {
      name: 'Cemetery map',
      exact: true,
    })
  ).toBeVisible()
})

test('AT-10 Cemetery search field', async ({ page }) => {
  await page.goto('/cemeteries/map')

  const input = page.getByLabel(
    'Search cemetery name or location'
  )

  await expect(input).toBeVisible()

  await input.fill('Dhaka')

  await expect(input).toHaveValue('Dhaka')
})

// =========================================
// AUTHENTICATION TESTING
// =========================================

test('AT-11 Login page loads', async ({ page }) => {
  await page.goto('/login')

  await expect(
    page.getByRole('heading', {
      name: 'Welcome back',
    })
  ).toBeVisible()

  await expect(page.locator('#email')).toBeVisible()

  await expect(page.locator('#password')).toBeVisible()
})

test('AT-12 Empty login validation', async ({ page }) => {
  await page.goto('/login')

  await page.getByRole('button', {
    name: 'Sign in',
    exact: true,
  }).click()

  const valid = await page.locator('#email').evaluate(
    element => element.checkValidity()
  )

  expect(valid).toBe(false)
})

test('AT-13 Invalid email validation', async ({ page }) => {
  await page.goto('/login')

  await page.locator('#email').fill('invalid-email')

  await page.locator('#password').fill('TestPassword123')

  const valid = await page.locator('#email').evaluate(
    element => element.checkValidity()
  )

  expect(valid).toBe(false)
})

test('AT-14 Incorrect login error handling', async ({ page }) => {
  await page.goto('/login')

  await page.locator('#email').fill('test@example.com')

  await page.locator('#password').fill('WrongPassword123')

  await page.getByRole('button', {
    name: 'Sign in',
    exact: true,
  }).click()

  await expect(
    page.getByRole('alert')
  ).toContainText(/Invalid login credentials/i)
})

test('AT-15 Registration page loads', async ({ page }) => {
  await page.goto('/register')

  await expect(
    page.getByRole('heading', {
      name: 'Create your account',
    })
  ).toBeVisible()

  await expect(page.locator('#displayName')).toBeVisible()

  await expect(page.locator('#email')).toBeVisible()

  await expect(page.locator('#password')).toBeVisible()
})

test('AT-16 Short password validation', async ({ page }) => {
  await page.goto('/register')

  await page.locator('#displayName').fill('Test User')

  await page.locator('#email').fill('test@example.com')

  await page.locator('#password').fill('123')

  const valid = await page.locator('#password').evaluate(
    element => element.checkValidity()
  )

  expect(valid).toBe(false)
})

test('AT-17 Forgot password navigation', async ({ page }) => {
  await page.goto('/login')

  await page.getByText('Forgot password?').click()

  await expect(page).toHaveURL(/\/forgot-password$/)

  await expect(
    page.getByRole('heading', {
      name: 'Reset your password',
    })
  ).toBeVisible()
})

// =========================================
// ACCESS CONTROL TESTING
// =========================================

test('AT-18 Guest profile access restriction', async ({ page }) => {
  await page.goto('/profile')

  await expect(page).toHaveURL(/\/login$/)
})

test('AT-19 Guest admin access restriction', async ({ page }) => {
  await page.goto('/admin')

  await expect(page).toHaveURL(/\/admin\/login$/)

  await expect(
    page.getByRole('heading', {
      name: 'Administrator sign in',
    })
  ).toBeVisible()
})

// =========================================
// MOBILE RESPONSIVENESS
// =========================================

test('AT-20 Mobile navigation opening and closing', async ({ page }) => {
  await page.setViewportSize({
    width: 390,
    height: 844,
  })

  await page.goto('/')

  await page.getByRole('button', {
    name: 'Open navigation menu',
  }).click()

  await expect(
    page.getByRole('navigation', {
      name: 'Mobile navigation',
    })
  ).toBeVisible()

  await page.getByRole('button', {
    name: 'Close navigation menu',
  }).click()

  await expect(
    page.getByRole('navigation', {
      name: 'Mobile navigation',
    })
  ).toBeHidden()
})