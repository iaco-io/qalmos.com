import { expect, test, type Page } from '@playwright/test'

// the agenda, ready, with nothing in it
test.beforeEach(async ({ page }) => {
  await page.goto('/agenda')
  await expect(page.locator('.field input')).toBeVisible()
})

// a new entry, typed and sent with the keyboard
async function add(page: Page, title: string) {
  await page.locator('.field input').fill(title)
  await page.keyboard.press('Enter')
  await expect(row(page, title)).toBeVisible()
}

const row = (page: Page, title: string) => page.locator('.entry', { hasText: title })

// a swipe on a row, with the mouse (right: done; left: its buttons)
async function swipe(page: Page, title: string, by: number) {
  const box = (await row(page, title).boundingBox())!
  const y = box.y + box.height / 2
  const x = by > 0 ? box.x + 30 : box.x + box.width - 30
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + by, y, { steps: 8 })
  await page.mouse.up()
}

// the search bar, pulled down with the wheel at the top of the list
async function openSearch(page: Page) {
  await page.mouse.move(195, 400)
  await page.mouse.wheel(0, -150)
  await expect(page.locator('.search input')).toBeFocused()
}

test('an entry is added to the day', async ({ page }) => {
  await add(page, 'call mum')
  await expect(page.locator('.field input')).toHaveValue('')
})

test('a swipe to the right marks it done, and back', async ({ page }) => {
  await add(page, 'water the plants')
  await swipe(page, 'water the plants', 120)
  await expect(row(page, 'water the plants')).toHaveClass(/done/)
  await swipe(page, 'water the plants', 120)
  await expect(row(page, 'water the plants')).not.toHaveClass(/done/)
})

test('a swipe to the left shows its buttons, and one moves it to tomorrow', async ({ page }) => {
  await add(page, 'buy oat milk')
  await swipe(page, 'buy oat milk', -160)
  await row(page, 'buy oat milk').getByRole('button', { name: 'move to tomorrow' }).click()
  await expect(row(page, 'buy oat milk')).toHaveCount(0)
})

test('a new folder, and an entry moved into it from its editor', async ({ page }) => {
  await page.locator('.inbox').click()
  await page.getByRole('button', { name: 'new folder' }).click()
  await page.keyboard.type('home')
  await page.keyboard.press('Enter')
  await expect(page.locator('.folderbar [aria-selected=true]')).toHaveText('home')
  await page.locator('.inbox').click() // back to the day

  await add(page, 'paint the door')
  await row(page, 'paint the door').locator('.title').click()
  await page.locator('.editor').getByRole('button', { name: 'move to a folder' }).click()
  await page.locator('dialog[open]').getByRole('button', { name: 'home' }).click()
  await page.getByRole('button', { name: 'move to that folder' }).click()
  await expect(page.locator('.editor .end')).toContainText('home')
})

test('notes: markdown, a checkbox to tick, a link', async ({ page }) => {
  await add(page, 'plan the trip')
  await row(page, 'plan the trip').locator('.title').click()
  await expect(page.locator('.editor').getByRole('textbox', { name: 'title' })).toBeFocused()
  await page.keyboard.press('Enter') // on to the notes (once their editor has loaded)
  await expect(page.locator('.cm-content')).toBeFocused()
  await page.keyboard.type('read [the guide](https://example.org)')
  await page.keyboard.press('Enter')
  await page.keyboard.type('- [ ] book the train')

  // gone and back: it was all saved, and it shows as it reads (the title is focused, not the notes)
  const reopen = async () => {
    await page.locator('.editor').getByRole('button', { name: 'back' }).click()
    await expect(page.locator('.editor')).toHaveCount(0)
    await row(page, 'plan the trip').locator('.title').click()
  }
  await reopen()
  await expect(page.locator('.cm-content')).toContainText('read the guide') // what was saved, as it reads
  await expect(page.locator('.cm-link.cm-named')).toHaveText('the guide')
  const box = page.locator('.cm-box')
  await expect(box).toHaveAttribute('aria-checked', 'false')
  await box.click()
  await expect(box).toHaveAttribute('aria-checked', 'true')
  await reopen()
  await expect(page.locator('.cm-box')).toHaveAttribute('aria-checked', 'true')
})

test('search: pulled down, it finds titles from three letters, with . and .*', async ({ page }) => {
  for (const title of ['call mum', 'cell phone', 'call the bank', 'save 50% more']) await add(page, title)
  await openSearch(page)
  const titles = page.locator('.entry .title')

  await page.keyboard.type('ca')
  await expect(titles).toHaveCount(4) // two letters: the day as it was
  await page.keyboard.type('ll')
  await expect(titles).toHaveText(['call the bank', 'call mum'])
  await page.locator('.search input').fill('c.ll')
  await expect(titles).toHaveCount(3)
  await page.locator('.search input').fill('call.*bank')
  await expect(titles).toHaveText(['call the bank'])
  await page.locator('.search input').fill('50%')
  await expect(titles).toHaveText(['save 50% more'])
  await page.locator('.search input').fill('nothing like it')
  await expect(page.getByLabel('nothing found')).toBeVisible()

  // the X: empties the field, then closes the bar
  await page.getByRole('button', { name: 'clear' }).click()
  await expect(page.locator('.search input')).toHaveValue('')
  await page.getByRole('button', { name: 'close search' }).click()
  await expect(page.locator('.search')).toHaveCSS('height', '0px')
})

test('chronos shows its timers, and their total', async ({ page }) => {
  await page.locator('.chronos').click()
  const popup = page.locator('dialog[open]')
  await expect(popup.locator('.timers button')).toHaveCount(5)
  await expect(popup.locator('.total')).toContainText('79')
})

test('it opens offline, once its service worker is in', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', "playwright's webkit can't reload offline (an internal error), unlike safari")
  await add(page, 'still here')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()
  await expect(row(page, 'still here')).toBeVisible()
})
