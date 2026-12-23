import { expect, test as base } from '@playwright/test'
import type { Page } from '@playwright/test'

// The messages a healthy page may log; anything else (a Vue warning, a failed request, an exception) fails the test
const ALLOWED = [/Download the Vue Devtools/i, /\[vite\]/i]

const test = base.extend<{ problems: string[] }>({
  problems: [async ({ page }, use) => {
    const problems: string[] = []
    page.on('pageerror', error => problems.push(`exception: ${error.message}`))
    page.on('console', (message) => {
      if (!['error', 'warning'].includes(message.type())) return
      if (ALLOWED.some(pattern => pattern.test(message.text()))) return
      problems.push(`${message.type()}: ${message.text()}`)
    })
    await use(problems)
    expect(problems).toEqual([])
  }, { auto: true }]
})

// The page is rendered on the server before Vue takes over, so an early click does nothing: wait until Nuxt has hydrated
async function open(page: Page) {
  await page.goto('/')
  await page.waitForFunction(() => (window as unknown as { useNuxtApp?: () => { isHydrating: boolean } }).useNuxtApp?.().isHydrating === false)
}
async function openNewIdea(page: Page) {
  await open(page)
  await page.getByRole('button', { name: 'New idea' }).first().click()
  await expect(page.getByTestId('dirty')).toBeVisible()
}
const titleField = (page: Page) => page.getByRole('textbox', { name: 'Title' }).first()

test('the playground loads and offers a new idea', async ({ page }) => {
  await open(page)
  await expect(page.getByRole('heading', { name: 'Quillmancer workshop playground' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'New idea' }).first()).toBeVisible()
})

test('a new idea is not reported as changed until it is edited', async ({ page }) => {
  await openNewIdea(page)
  const status = page.getByTestId('dirty')
  // give the editor time to settle, then it must still say there are no changes
  await page.waitForTimeout(1000)
  await expect(status).toHaveText('no changes')

  await titleField(page).fill('The Reed Wraith')
  await expect(status).toHaveText('unsaved changes')
})

test('a new idea with every ruleset is not reported as changed', async ({ page }) => {
  await open(page)
  for (const label of ['SRD 5.2.1', 'Ironsworn oracles']) await page.getByRole('checkbox', { name: label }).check()
  await page.getByRole('button', { name: 'New idea' }).first().click()
  await expect(page.getByTestId('dirty')).toBeVisible()
  await page.waitForTimeout(1000)
  await expect(page.getByTestId('dirty')).toHaveText('no changes')
})

test('the prompt tab builds a prompt', async ({ page }) => {
  await openNewIdea(page)
  await page.getByRole('tab', { name: 'Prompt' }).click()
  await expect(page.locator('textarea').first()).toHaveValue(/Output only the JSON/)
})

test('the story viewer renders the Markdown of a story text', async ({ page }) => {
  await open(page)
  const text = page.locator('.workshop-markdown').filter({ hasText: 'A windy waystation.' })
  await expect(text).toBeVisible()
  await expect(text.locator('strong')).toHaveText('windy')
  await expect(text.locator('li')).toHaveCount(2)
})
